<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * A sign-in PIN: exactly four digits, and not one people pick first. A four-digit PIN only
 * has 10,000 possibilities; the login lockout (AuthController) is what keeps it safe.
 */
class Pin implements ValidationRule
{
    public const LENGTH = 4;

    /** Runs, repeats, keypad columns and favourites, which are tried first. */
    private const OBVIOUS = [
        '1234', '4321', '2345', '5432', '3456', '6543', '4567', '7654', '5678', '8765', '6789', '9876',
        '0123', '3210', '1212', '2121', '1122', '2580', '0852', '1004', '1010', '6969', '1357', '2468',
    ];

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || preg_match('/^\d{'.self::LENGTH.'}$/', $value) !== 1) {
            $fail('The PIN must be exactly '.self::LENGTH.' digits.');

            return;
        }
        if (count(array_unique(str_split($value))) === 1 || in_array($value, self::OBVIOUS, true)) {
            $fail('That PIN is too easy to guess. Choose another.');
        }
    }
}
