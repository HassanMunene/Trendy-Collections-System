<?php

namespace Database\Factories;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/** @extends Factory<User> */
class UserFactory extends Factory
{
    /** Every factory user signs in with this PIN unless a test gives another. */
    public const PIN = '5091';

    protected static ?string $pinHash;

    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'phone' => '2547'.fake()->unique()->numerify('########'),
            'role' => Role::Cashier->value,
            'active' => true,
            'must_change_pin' => false,
            'password' => static::$pinHash ??= Hash::make(self::PIN),
            'remember_token' => Str::random(10),
        ];
    }

    public function role(Role $role): static
    {
        return $this->state(fn () => ['role' => $role->value]);
    }

    public function owner(): static
    {
        return $this->role(Role::Owner);
    }

    public function superadmin(): static
    {
        return $this->owner()->afterMaking(fn (User $u) => $u->is_superadmin = true);
    }
}
