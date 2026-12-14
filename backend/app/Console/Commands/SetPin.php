<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Rules\Pin;
use App\Services\Audit;
use App\Support\Phone;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Validator;

use function Laravel\Prompts\password;

/**
 * Gives an existing account a temporary PIN from the server, for when nobody can sign in to
 * use Reset PIN: right after the switch from passwords (old passwords do not fit the PIN pad),
 * or when the owner has forgotten their own PIN. The person must choose a new PIN on sign-in.
 *
 * php artisan trendy:set-pin 0712345678        (asks for the PIN)
 */
class SetPin extends Command
{
    protected $signature = 'trendy:set-pin
        {phone : The account\'s mobile number}
        {--pin= : Avoid in shared terminals; it stays in shell history}';

    protected $description = 'Give an existing account a temporary 4-digit PIN';

    public function handle(): int
    {
        $phone = Phone::normalize((string) $this->argument('phone'));
        $user = $phone ? User::where('phone', $phone)->first() : null;
        if (! $user) {
            $this->error('No account has that phone number.');

            return self::FAILURE;
        }

        $pin = (string) ($this->option('pin') ?? password("Temporary PIN for {$user->name}", required: true));
        $validator = Validator::make(['pin' => $pin], ['pin' => ['required', 'string', new Pin]]);
        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }

        $user->forceFill(['password' => $pin, 'must_change_pin' => true])->save();
        // Same as Reset PIN in the app: sign them out everywhere and lift any lockout.
        DB::table('sessions')->where('user_id', $user->id)->delete();
        RateLimiter::clear('login-phone:'.$user->phone);
        Audit::record(null, 'staff.pin_reset', $user, ['via' => 'console']);

        $this->info("Temporary PIN set for {$user->name} ({$user->phone}). They choose their own PIN when they sign in.");

        return self::SUCCESS;
    }
}
