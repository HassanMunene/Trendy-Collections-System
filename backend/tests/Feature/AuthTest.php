<?php

namespace Tests\Feature;

use App\Enums\Role;
use Database\Factories\UserFactory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_sign_in_with_a_phone_number_typed_any_way_and_a_pin(): void
    {
        $this->userWith(Role::Tailor, ['phone' => '254712345678']);

        foreach (['0712 345 678', '+254712345678', '712345678'] as $typed) {
            $this->spa()->postJson('/api/login', ['phone' => $typed, 'pin' => UserFactory::PIN])
                ->assertOk()
                ->assertJsonPath('data.phone', '254712345678')
                ->assertJsonPath('data.permissions.adjust_stock', false);
            $this->spa()->postJson('/api/logout')->assertOk();
        }
    }

    public function test_me_reports_the_idle_session_lifetime(): void
    {
        $user = $this->userWith(Role::Cashier);

        $this->spa()->actingAs($user)->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('data.session_lifetime_seconds', config('session.lifetime') * 60);

        $this->assertSame(12 * 60 * 60, config('session.lifetime') * 60);
    }

    public function test_wrong_pin_and_unknown_number_get_the_same_message(): void
    {
        $this->userWith(Role::Cashier, ['phone' => '254712345678']);

        $wrong = $this->spa()->postJson('/api/login', ['phone' => '0712345678', 'pin' => '0000'])->assertStatus(422);
        $unknown = $this->spa()->postJson('/api/login', ['phone' => '0799999999', 'pin' => '0000'])->assertStatus(422);
        $this->assertSame($wrong->json('errors.pin'), $unknown->json('errors.pin'));
        $this->assertGuest('web');
    }

    public function test_a_number_that_is_not_a_kenyan_mobile_is_explained(): void
    {
        $this->spa()->postJson('/api/login', ['phone' => '12345', 'pin' => '4826'])
            ->assertStatus(422)->assertJsonValidationErrors('phone');
    }

    public function test_switched_off_account_cannot_sign_in(): void
    {
        $this->userWith(Role::Cashier, ['phone' => '254712345678', 'active' => false]);

        $this->spa()->postJson('/api/login', ['phone' => '0712345678', 'pin' => UserFactory::PIN])
            ->assertStatus(422)->assertJsonValidationErrors('phone');
        $this->assertGuest('web');
    }

    public function test_five_wrong_pins_lock_the_number_from_any_device(): void
    {
        $this->userWith(Role::Cashier, ['phone' => '254712345678']);

        // Each guess from a different device: the lock follows the number, not the device.
        for ($i = 0; $i < 5; $i++) {
            $this->spa()->withServerVariables(['REMOTE_ADDR' => "10.0.0.{$i}"])
                ->postJson('/api/login', ['phone' => '0712345678', 'pin' => '000'.$i])->assertStatus(422);
        }

        // Even the right PIN is refused while the lock holds.
        $this->spa()->withServerVariables(['REMOTE_ADDR' => '10.0.0.99'])
            ->postJson('/api/login', ['phone' => '+254 712 345 678', 'pin' => UserFactory::PIN])
            ->assertStatus(429)->assertJsonPath('code', 'locked_out');
        $this->assertGuest('web');

        $this->travel(16)->minutes();
        $this->spa()->postJson('/api/login', ['phone' => '0712345678', 'pin' => UserFactory::PIN])->assertOk();
    }

    public function test_signing_in_and_out_all_day_never_locks_anyone_out(): void
    {
        $this->userWith(Role::Cashier, ['phone' => '254712345678']);

        for ($i = 0; $i < 12; $i++) {
            $this->spa()->postJson('/api/login', ['phone' => '0712345678', 'pin' => UserFactory::PIN])->assertOk();
            $this->spa()->postJson('/api/logout')->assertOk();
        }
    }

    public function test_a_right_pin_clears_earlier_wrong_ones(): void
    {
        $this->userWith(Role::Cashier, ['phone' => '254712345678']);

        for ($i = 0; $i < 4; $i++) {
            $this->spa()->postJson('/api/login', ['phone' => '0712345678', 'pin' => '000'.$i])->assertStatus(422);
        }
        $this->spa()->postJson('/api/login', ['phone' => '0712345678', 'pin' => UserFactory::PIN])->assertOk();
        $this->spa()->postJson('/api/logout');

        // The count starts again: four more mistakes still do not lock the number.
        for ($i = 0; $i < 4; $i++) {
            $this->spa()->postJson('/api/login', ['phone' => '0712345678', 'pin' => '000'.$i])->assertStatus(422);
        }
        $this->spa()->postJson('/api/login', ['phone' => '0712345678', 'pin' => UserFactory::PIN])->assertOk();
    }

    public function test_guest_cannot_reach_the_api(): void
    {
        $this->spa()->getJson('/api/rolls')->assertUnauthorized();
        $this->spa()->getJson('/api/dashboard')->assertUnauthorized();
    }

    public function test_temporary_pin_must_be_changed_before_using_the_shop_screens(): void
    {
        $user = $this->userWith(Role::Cashier, ['password' => '7391', 'must_change_pin' => true]);

        $this->spa()->actingAs($user)->getJson('/api/rolls')
            ->assertForbidden()->assertJsonPath('code', 'pin_change_required');
        $this->spa()->actingAs($user)->getJson('/api/me')->assertOk()->assertJsonPath('data.must_change_pin', true);

        $this->spa()->actingAs($user)->postJson('/api/me/pin', [
            'current_pin' => '7391',
            'pin' => '8064',
            'pin_confirmation' => '8064',
        ])->assertOk()->assertJsonPath('data.must_change_pin', false);

        $this->spa()->actingAs($user->fresh())->getJson('/api/rolls')->assertOk();
    }

    public function test_changing_the_pin_checks_the_current_one_and_the_confirmation(): void
    {
        $user = $this->userWith(Role::Cashier);

        $this->spa()->actingAs($user)->postJson('/api/me/pin', [
            'current_pin' => '0000', 'pin' => '8064', 'pin_confirmation' => '8064',
        ])->assertStatus(422)->assertJsonValidationErrors('current_pin');

        $this->spa()->actingAs($user)->postJson('/api/me/pin', [
            'current_pin' => UserFactory::PIN, 'pin' => '8064', 'pin_confirmation' => '8065',
        ])->assertStatus(422)->assertJsonValidationErrors('pin');
    }

    public function test_a_pin_is_four_digits_and_not_easy_to_guess(): void
    {
        $user = $this->userWith(Role::Cashier);

        foreach (['123', '12345', 'abcd', '1234', '0000', '2580', '9876'] as $bad) {
            $this->spa()->actingAs($user)->postJson('/api/me/pin', [
                'current_pin' => UserFactory::PIN, 'pin' => $bad, 'pin_confirmation' => $bad,
            ])->assertStatus(422)->assertJsonValidationErrors('pin');
        }

        $this->spa()->actingAs($user)->postJson('/api/me/pin', [
            'current_pin' => UserFactory::PIN, 'pin' => '0417', 'pin_confirmation' => '0417',
        ])->assertOk();
    }
}
