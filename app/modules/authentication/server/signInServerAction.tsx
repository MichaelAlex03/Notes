'use server'

import bcrypt from "bcryptjs";
import { SignIn, SignInForm } from "../types/sign-in-schema"
import { supabaseAdmin } from "@/supabase/adminClient";
import { createJWT, createRefreshToken } from "../lib/signIn";
import { cookies } from "next/headers";
import { headers } from 'next/headers'
import { authLogger } from "./logger";

const RATE_LIMIT_SIGN_IN_WINDOW_MS = 300000

export const signIn = async (data: SignIn) => {

	const validData = SignInForm.safeParse(data)

	if (!validData.success) {
		authLogger.error('Invalid email or password')
		return {
			success: false,
			error: 'Sign in payload data invalid',
		}
	}

	const { email, password } = validData.data

	const h = await headers()
	const ip = h.get('x-forwarded-for')?.split(',')[0].trim() ?? h.get('x-real-ip') ?? 'unknown'

	// Rate limit by IP to prevent an attacker from spreading requests across many
	// email addresses to bypass per-email limits.
	const { data: ipRateLimits, error: ipRateLimitError } = await supabaseAdmin.rpc('check_rate_limit', {
		p_event_type: 'sign.in',
		p_window_size_ms: RATE_LIMIT_SIGN_IN_WINDOW_MS,
		p_identifier: ip,
		p_threshold: 10
	})

	if (!ipRateLimits || ipRateLimitError) return { success: false, error: 'Unable to fetch rate limits' }
	if (!ipRateLimits[0].allowed) {
		authLogger.warn({ ip }, "IP rate limit exceeded")
		const remainingMinutes = Math.ceil((new Date(ipRateLimits[0].windowend).getTime() - Date.now()) / 60000)
		return { success: false, error: `Too many attempts, try again in ${remainingMinutes} minutes` }
	}

	// Rate limit by email to prevent an attacker from brute-forcing a single
	// account's password from many different IP addresses.
	const { data: emailRateLimits, error: emailRateLimitError } = await supabaseAdmin.rpc('check_rate_limit', {
		p_event_type: 'sign.in',
		p_window_size_ms: RATE_LIMIT_SIGN_IN_WINDOW_MS,
		p_identifier: email,
		p_threshold: 5
	})

	if (!emailRateLimits || emailRateLimitError) return { success: false, error: 'Unable to fetch rate limits' }
	if (!emailRateLimits[0].allowed) {
		authLogger.warn({ email }, 'Rate limit exceeded for email')
		const remainingMinutes = Math.ceil((new Date(emailRateLimits[0].windowend).getTime() - Date.now()) / 60000)
		return { success: false, error: `Too many attempts, try again in ${remainingMinutes} minutes` }
	}

	const { data: userData, error } = await supabaseAdmin
		.from('users')
		.select('user_email, user_password, id')
		.eq('user_email', email)
		.eq('authenticated', true)
		.single()

	if (error || !userData) {
		return {
			success: false,
			'error': 'Unable to find user',
			accessToken: ''
		}
	}

	const hashedPass = await bcrypt.compare(password, userData.user_password)

	if (!hashedPass) {
		return {
			success: false,
			'error': 'Incorrect password',
		}
	}

	const accessToken = await createJWT({ sub: userData.id, role: 'authenticated' });
	const refreshToken = await createRefreshToken({ sub: userData.id, role: 'authenticated' });

	const { error: insertError } = await supabaseAdmin
		.from('users')
		.update({
			...userData,
			refresh_token: refreshToken
		})
		.eq('user_email', email)

	if (insertError) {
		return {
			success: false,
			'error': 'Unable to insert refresh token',
		}
	}

	const cookieStore = await cookies();

	cookieStore.set('access_token', accessToken, {
		httpOnly: true,
		secure: process.env.NODE_ENV === 'production',
		sameSite: 'strict',
		path: '/',
		maxAge: 60 * 30, // 30 min
	})

	// 2. Refresh Token Cookie
	cookieStore.set('refresh_token', refreshToken, {
		httpOnly: true,
		secure: process.env.NODE_ENV === 'production',
		sameSite: 'lax',
		path: '/',
		maxAge: 60 * 60,
	});

	authLogger.info('User signed in')

	return {
		success: true,
		'error': '',
	}

}
