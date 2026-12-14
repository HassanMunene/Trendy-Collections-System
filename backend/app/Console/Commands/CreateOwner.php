<?php

namespace App\Console\Commands;

use App\Enums\Role;
use App\Models\User;
use App\Rules\Pin;
use App\Services\Audit;
use App\Support\Phone;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;

use function Laravel\Prompts\password;
use function Laravel\Prompts\text;

/**
 * php artisan trendy:create-owner            (asks questions)
 * php artisan trendy:create-owner --superadmin
 */
class CreateOwner extends Command
{
    protected $signature = 'trendy:create-owner
        {--superadmin : Mark this account as the superadmin (oversight account)}
        {--name=} {--phone=} {--pin= : Avoid in shared terminals; it stays in shell history}';

    protected $description = 'Create an owner account (optionally the superadmin)';

    public function handle(): int
    {
        $superadmin = (bool) $this->option('superadmin');
        if ($superadmin && User::where('is_superadmin', true)->exists()) {
            $this->error('A superadmin account already exists.');

            return self::FAILURE;
        }

        $input = [
            'name' => $this->option('name') ?? text('Full name', required: true),
            'phone' => Phone::normalize($this->option('phone') ?? text('Mobile number (used to sign in)', required: true)),
            'pin' => $this->option('pin') ?? password('4-digit PIN', required: true),
        ];

        $validator = Validator::make($input, [
            'name' => ['required', 'string', 'max:100'],
            'phone' => ['required', 'unique:users,phone'],
            'pin' => ['required', 'string', new Pin],
        ], ['phone.required' => 'Enter a Kenyan mobile number like 0712 345 678.']);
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
        ]);
        $user->is_superadmin = $superadmin;
        $user->save();
        Audit::record(null, $superadmin ? 'staff.superadmin_created' : 'staff.owner_created', $user, ['phone' => $user->phone, 'via' => 'console']);

        $this->info(($superadmin ? 'Superadmin' : 'Owner')." account for {$user->phone} created.");

        return self::SUCCESS;
    }
}
