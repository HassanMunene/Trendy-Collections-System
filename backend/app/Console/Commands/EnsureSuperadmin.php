<?php

namespace App\Console\Commands;

use App\Enums\Role;
use App\Models\User;
use App\Rules\Pin;
use App\Services\Audit;
use App\Support\Phone;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;

/**
 * Creates the superadmin from the SUPERADMIN_* environment variables.
 *
 * Runs on every deploy (docker/entrypoint.sh), so it must be idempotent:
 * the existing account is never modified or duplicated.
 *
 * php artisan trendy:ensure-superadmin
 * php artisan trendy:ensure-superadmin --phone=0711000222 --pin=4826 --name=Boss
 */
class EnsureSuperadmin extends Command
{
    protected $signature = 'trendy:ensure-superadmin
        {--name=} {--phone=} {--pin=}';

    protected $description = 'Create the superadmin from SUPERADMIN_* env vars if it does not exist yet';

    public function handle(): int
    {
        $input = [
            'name' => $this->option('name') ?: config('trendy.superadmin.name'),
            'phone' => $this->option('phone') ?: config('trendy.superadmin.phone'),
            'pin' => (string) ($this->option('pin') ?: config('trendy.superadmin.pin')),
        ];

        if (blank($input['phone']) || blank($input['pin'])) {
            $this->info('SUPERADMIN_PHONE / SUPERADMIN_PIN not set - skipping superadmin creation.');

            return self::SUCCESS;
        }

        $existing = User::where('is_superadmin', true)->first();
        if ($existing) {
            $this->info("Superadmin {$existing->phone} already exists - leaving it untouched.");

            return self::SUCCESS;
        }

        $input['phone'] = Phone::normalize($input['phone']);
        $validator = Validator::make($input, [
            'name' => ['required', 'string', 'max:100'],
            'phone' => ['required', 'unique:users,phone'],
            'pin' => ['required', 'string', new Pin],
        ], [
            'phone.required' => 'SUPERADMIN_PHONE must be a Kenyan mobile number like 0712 345 678.',
            'phone.unique' => 'SUPERADMIN_PHONE is already used by another account; no superadmin was created.',
        ]);
        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }

        $user = new User([
            'name' => $input['name'],
            'phone' => $input['phone'],
            'password' => $input['pin'],
            'role' => Role::Owner->value,
            'active' => true,
            'must_change_pin' => false,
        ]);
        $user->is_superadmin = true;
        $user->save();

        Audit::record(null, 'staff.superadmin_created', $user, ['phone' => $user->phone, 'via' => 'env']);

        $this->info("Superadmin {$user->phone} created from environment variables.");

        return self::SUCCESS;
    }
}
