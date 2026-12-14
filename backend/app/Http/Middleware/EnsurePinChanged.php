<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** A staff member with a temporary PIN must choose their own before using the shop screens. */
class EnsurePinChanged
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()?->must_change_pin) {
            return response()->json([
                'message' => 'Please choose your own PIN first.',
                'code' => 'pin_change_required',
            ], 403);
        }

        return $next($request);
    }
}
