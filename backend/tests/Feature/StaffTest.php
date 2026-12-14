<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\AuditEvent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class StaffTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_creates_a_staff_account_that_must_choose_its_own_pin(): void
    {
        $owner = $this->userWith(Role::Owner);

        $this->spa()->actingAs($owner)->postJson('/api/staff', [
            'name' => 'Amina Hassan',
            'phone' => '0722 000 111',
            'role' => 'tailor',
            'pin' => '3907',
        ])->assertCreated()
            ->assertJsonPath('data.phone', '254722000111')
            ->assertJsonPath('data.must_change_pin', true)
            ->assertJsonMissingPath('data.pin');

        $this->assertDatabaseHas('audit_events', ['action' => 'staff.created', 'actor_id' => $owner->id]);

        // The new person signs in with that number and the temporary PIN.
        $this->spa()->postJson('/api/logout');
        $this->spa()->postJson('/api/login', ['phone' => '0722000111', 'pin' => '3907'])
            ->assertOk()->assertJsonPath('data.must_change_pin', true);
    }

    public function test_every_account_needs_its_own_phone_number_and_a_proper_pin(): void
    {
        $owner = $this->userWith(Role::Owner);
        $this->userWith(Role::Tailor, ['phone' => '254722000111']);

        $this->spa()->actingAs($owner)->postJson('/api/staff', [
            'name' => 'No phone', 'role' => 'tailor', 'pin' => '3907',
        ])->assertStatus(422)->assertJsonValidationErrors('phone');

        $this->spa()->actingAs($owner)->postJson('/api/staff', [
            'name' => 'Same phone', 'phone' => '0722 000 111', 'role' => 'tailor', 'pin' => '3907',
        ])->assertStatus(422)->assertJsonValidationErrors('phone');

        $this->spa()->actingAs($owner)->postJson('/api/staff', [
            'name' => 'Easy PIN', 'phone' => '0722 000 222', 'role' => 'tailor', 'pin' => '1111',
        ])->assertStatus(422)->assertJsonValidationErrors('pin');
    }

    public function test_only_owner_can_manage_staff(): void
    {
        foreach ([Role::Manager, Role::Cashier, Role::Cutter, Role::Tailor] as $role) {
            $user = $this->userWith($role);
            $this->spa()->actingAs($user)->getJson('/api/staff')->assertForbidden();
            $this->spa()->actingAs($user)->postJson('/api/staff', [
                'name' => 'X', 'phone' => '0733 000 00'.$role->value[0], 'role' => 'owner', 'pin' => '3907',
            ])->assertForbidden();
        }
    }

    public function test_owner_cannot_switch_off_themselves_or_the_last_owner(): void
    {
        $owner = $this->userWith(Role::Owner);

        $this->spa()->actingAs($owner)->postJson("/api/staff/{$owner->id}/active", ['active' => false])
            ->assertStatus(422);
        $this->spa()->actingAs($owner)->patchJson("/api/staff/{$owner->id}", [
            'name' => $owner->name, 'phone' => $owner->phone, 'role' => 'manager',
        ])->assertStatus(422)->assertJsonValidationErrors('role');

        $this->assertSame(Role::Owner->value, $owner->fresh()->role);
    }

    public function test_switching_off_staff_and_reset_pin(): void
    {
        $owner = $this->userWith(Role::Owner);
        $cashier = $this->userWith(Role::Cashier);

        $this->spa()->actingAs($owner)->postJson("/api/staff/{$cashier->id}/active", ['active' => false])
            ->assertOk()->assertJsonPath('data.active', false);

        $this->spa()->actingAs($owner)->postJson("/api/staff/{$cashier->id}/reset-pin", [
            'pin' => '6152', 'pin_confirmation' => '6152',
        ])->assertOk()->assertJsonPath('data.must_change_pin', true);

        $this->assertTrue(Hash::check('6152', $cashier->fresh()->password));
        $this->assertTrue($cashier->fresh()->must_change_pin);
    }

    public function test_resetting_a_pin_lifts_a_lockout(): void
    {
        $owner = $this->userWith(Role::Owner);
        $cashier = $this->userWith(Role::Cashier, ['phone' => '254712345678']);
        for ($i = 0; $i < 5; $i++) {
            $this->spa()->postJson('/api/login', ['phone' => '0712345678', 'pin' => '000'.$i]);
        }
        $this->spa()->postJson('/api/login', ['phone' => '0712345678', 'pin' => '6152'])->assertStatus(429);

        $this->spa()->actingAs($owner)->postJson("/api/staff/{$cashier->id}/reset-pin", [
            'pin' => '6152', 'pin_confirmation' => '6152',
        ])->assertOk();
        $this->app['auth']->forgetGuards();

        $this->spa()->postJson('/api/login', ['phone' => '0712345678', 'pin' => '6152'])->assertOk();
    }

    public function test_reset_pin_needs_a_confirmed_pin_and_is_not_for_yourself(): void
    {
        $owner = $this->userWith(Role::Owner);
        $cashier = $this->userWith(Role::Cashier);

        $this->spa()->actingAs($owner)->postJson("/api/staff/{$cashier->id}/reset-pin", [
            'pin' => '6152', 'pin_confirmation' => '6153',
        ])->assertStatus(422)->assertJsonValidationErrors('pin');

        $this->spa()->actingAs($owner)->postJson("/api/staff/{$owner->id}/reset-pin", [
            'pin' => '6152', 'pin_confirmation' => '6152',
        ])->assertStatus(422)->assertJsonValidationErrors('pin');
    }

    public function test_superadmin_account_cannot_be_switched_off_even_by_itself(): void
    {
        $super = User::factory()->superadmin()->create();

        $this->spa()->actingAs($super)->postJson("/api/staff/{$super->id}/active", ['active' => false])
            ->assertStatus(422)->assertJsonValidationErrors('active');

        $this->assertTrue($super->fresh()->active);
    }

    public function test_ordinary_owner_cannot_change_the_superadmin(): void
    {
        $owner = $this->userWith(Role::Owner);
        $super = User::factory()->superadmin()->create();

        $this->spa()->actingAs($owner)->postJson("/api/staff/{$super->id}/reset-pin")->assertForbidden();
        $this->spa()->actingAs($owner)->postJson("/api/staff/{$super->id}/active", ['active' => false])->assertForbidden();
        $this->assertSame(0, AuditEvent::where('action', 'staff.pin_reset')->count());
    }

    public function test_superadmin_flag_cannot_be_set_through_the_api(): void
    {
        $owner = $this->userWith(Role::Owner);

        $id = $this->spa()->actingAs($owner)->postJson('/api/staff', [
            'name' => 'Sneaky', 'phone' => '0733 111 222', 'role' => 'owner', 'pin' => '3907', 'is_superadmin' => true,
        ])->assertCreated()->json('data.id');

        $this->assertFalse(User::find($id)->is_superadmin);
    }

    public function test_create_owner_command(): void
    {
        $this->artisan('trendy:create-owner', [
            '--superadmin' => true, '--name' => 'Mum', '--phone' => '0711222333', '--pin' => '4826',
        ])->assertSuccessful();

        $mum = User::where('phone', '254711222333')->firstOrFail();
        $this->assertTrue($mum->is_superadmin);
        $this->assertTrue(Hash::check('4826', $mum->password));

        $this->artisan('trendy:create-owner', [
            '--superadmin' => true, '--name' => 'Two', '--phone' => '0711222444', '--pin' => '4826',
        ])->assertFailed();

        // An easy PIN is refused.
        $this->artisan('trendy:create-owner', ['--name' => 'Three', '--phone' => '0711222555', '--pin' => '1234'])->assertFailed();
        $this->assertSame(0, User::where('phone', '254711222555')->count());
    }

    public function test_set_pin_command_gives_an_existing_account_a_temporary_pin(): void
    {
        $owner = User::factory()->create(['phone' => '254711222333', 'password' => 'an-old-password', 'must_change_pin' => false]);

        $this->artisan('trendy:set-pin', ['phone' => '0711 222 333', '--pin' => '4826'])->assertSuccessful();

        $owner->refresh();
        $this->assertTrue(Hash::check('4826', $owner->password));
        $this->assertTrue($owner->must_change_pin);

        $this->artisan('trendy:set-pin', ['phone' => '0711222333', '--pin' => '1234'])->assertFailed();
        $this->artisan('trendy:set-pin', ['phone' => '0799999999', '--pin' => '4826'])->assertFailed();
        $this->assertTrue(Hash::check('4826', $owner->fresh()->password));
    }

    public function test_ensure_superadmin_command_creates_it_from_config_once(): void
    {
        config([
            'trendy.superadmin.name' => 'Shop Owner',
            'trendy.superadmin.phone' => '0711 000 222',
            'trendy.superadmin.pin' => '4826',
        ]);

        $this->artisan('trendy:ensure-superadmin')->assertSuccessful();

        $boss = User::where('phone', '254711000222')->firstOrFail();
        $this->assertTrue($boss->is_superadmin);
        $this->assertTrue($boss->active);
        $this->assertFalse($boss->must_change_pin);
        $this->assertTrue(Hash::check('4826', $boss->password));

        // Running again (every deploy) must not duplicate or reset the account.
        $boss->update(['password' => '9370']);
        $this->artisan('trendy:ensure-superadmin')->assertSuccessful();

        $this->assertSame(1, User::where('is_superadmin', true)->count());
        $this->assertTrue(Hash::check('9370', $boss->fresh()->password));
    }

    public function test_ensure_superadmin_command_skips_when_credentials_are_not_configured(): void
    {
        config([
            'trendy.superadmin.phone' => null,
            'trendy.superadmin.pin' => null,
        ]);

        $this->artisan('trendy:ensure-superadmin')->assertSuccessful();

        $this->assertSame(0, User::count());
    }
}
