<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Rules\Pin;
use App\Services\Audit;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /** Wrong PINs allowed per phone number before it is locked. */
    public const MAX_WRONG_PINS = 5;

    /** How long a phone number stays locked, in seconds. */
    public const LOCKOUT_SECONDS = 15 * 60;

    /**
     * Sign in with a phone number and a 4-digit PIN.
     *
     * A PIN has only 10,000 possibilities, so wrong PINs are counted per phone number, from
     * any device: after 5 the number is locked for 15 minutes. Guessing a PIN then takes
     * weeks, and the real person notices long before. Only wrong PINs count, so staff
     * signing in and out all day on a shared computer never lock themselves out.
     */
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'phone' => ['required', 'string', 'max:20'],
            'pin' => ['required', 'string', 'max:20'],
        ]);

        $phone = Phone::normalize($data['phone']);
        if ($phone === null) {
            throw ValidationException::withMessages(['phone' => 'Enter a Kenyan mobile number like 0712 345 678.']);
        }

        $key = 'login-phone:'.$phone;
        if (RateLimiter::tooManyAttempts($key, self::MAX_WRONG_PINS)) {
            $minutes = (int) ceil(RateLimiter::availableIn($key) / 60);

            return response()->json([
                'message' => "Too many wrong PINs. Try again in {$minutes} minutes, or ask the owner to reset your PIN.",
                'code' => 'locked_out',
            ], 429);
        }

        $user = User::where('phone', $phone)->first();

        // Same message for "no such number" and "wrong PIN" so accounts cannot be found by guessing.
        if (! $user || ! Hash::check($data['pin'], $user->password)) {
            RateLimiter::hit($key, self::LOCKOUT_SECONDS);
            throw ValidationException::withMessages(['pin' => 'Wrong phone number or PIN.']);
        }
        if (! $user->active) {
            throw ValidationException::withMessages(['phone' => 'This account has been switched off. Ask the owner.']);
        }

        RateLimiter::clear($key);
        Auth::guard('web')->login($user);
        $request->session()->regenerate();
        $user->forceFill(['last_login_at' => now()])->save();
        Audit::record($user, 'auth.login', $user);

        return response()->json(['data' => UserResource::me($user)]);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        if ($user) {
            Audit::record($user, 'auth.logout', $user);
        }

        return response()->json(['ok' => true]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['data' => UserResource::me($request->user())]);
    }

    /** Choose your own PIN: after the owner gave you a temporary one, or any time from My account. */
    public function changePin(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'current_pin' => ['required', 'string', 'current_password:web'],
            'pin' => ['required', 'string', 'confirmed', 'different:current_pin', new Pin],
        ], [
            'current_pin.current_password' => 'That is not your current PIN.',
            'pin.different' => 'Choose a PIN different from the current one.',
            'pin.confirmed' => 'The two PINs do not match.',
        ]);

        $user->forceFill([
            'password' => $data['pin'],
            'must_change_pin' => false,
        ])->save();
        Audit::record($user, 'auth.pin_changed', $user);

        return response()->json(['data' => UserResource::me($user)]);
    }
}
