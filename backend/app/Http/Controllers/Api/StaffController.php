<?php

namespace App\Http\Controllers\Api;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Rules\Pin;
use App\Services\Audit;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Owner-only: create staff accounts, change roles, reset PINs, switch accounts off. */
class StaffController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        Gate::authorize('manage-staff');

        return UserResource::collection(User::orderByDesc('active')->orderBy('name')->get());
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('manage-staff');
        $data = $this->validated($request);

        $pin = $data['pin'];
        unset($data['pin']);
        $user = User::create($data + ['password' => $pin, 'must_change_pin' => true, 'active' => true]);
        Audit::record($request->user(), 'staff.created', $user, ['phone' => $user->phone, 'role' => $user->role]);

        return (new UserResource($user))->response()->setStatusCode(201);
    }

    public function update(Request $request, User $staff): UserResource
    {
        Gate::authorize('manage-staff');
        $this->guardTarget($request->user(), $staff);
        $data = $this->validated($request, $staff);
        unset($data['pin']);

        return DB::transaction(function () use ($request, $staff, $data) {
            if ($staff->role === Role::Owner->value && $data['role'] !== Role::Owner->value) {
                $this->ensureAnotherOwner($staff);
            }
            $before = $staff->only(['name', 'phone', 'role']);
            $staff->update($data);
            Audit::record($request->user(), 'staff.updated', $staff, [
                'before' => array_map(fn ($v) => $v instanceof Role ? $v->value : $v, $before),
                'after' => $staff->only(['name', 'phone']) + ['role' => $staff->role],
            ]);

            return new UserResource($staff);
        });
    }

    /** Owner gives a temporary PIN (forgotten PIN); the staff member chooses their own on next sign-in. */
    public function resetPin(Request $request, User $staff): UserResource
    {
        Gate::authorize('manage-staff');
        $this->guardTarget($request->user(), $staff);

        if ($staff->is($request->user())) {
            throw ValidationException::withMessages(['pin' => 'Change your own PIN from My account.']);
        }

        $data = $request->validate([
            'pin' => ['required', 'string', new Pin, 'confirmed'],
        ], ['pin.confirmed' => 'The two PINs do not match.']);

        $staff->forceFill(['password' => $data['pin'], 'must_change_pin' => true])->save();
        // Sign the person out everywhere, and lift any lockout from wrong PINs.
        DB::table('sessions')->where('user_id', $staff->id)->delete();
        RateLimiter::clear('login-phone:'.$staff->phone);
        Audit::record($request->user(), 'staff.pin_reset', $staff);

        return new UserResource($staff->fresh());
    }

    public function setActive(Request $request, User $staff): UserResource
    {
        Gate::authorize('manage-staff');
        $this->guardTarget($request->user(), $staff);
        $active = $request->validate(['active' => ['required', 'boolean']])['active'];

        if ($staff->is_superadmin && ! $active) {
            throw ValidationException::withMessages(['active' => 'The superadmin account cannot be switched off.']);
        }

        if ($staff->is($request->user()) && ! $active) {
            throw ValidationException::withMessages(['active' => 'You cannot switch off your own account.']);
        }

        return DB::transaction(function () use ($request, $staff, $active) {
            if (! $active && $staff->role === Role::Owner->value) {
                $this->ensureAnotherOwner($staff);
            }
            $staff->forceFill(['active' => $active])->save();
            if (! $active) {
                DB::table('sessions')->where('user_id', $staff->id)->delete();
            }
            Audit::record($request->user(), $active ? 'staff.activated' : 'staff.deactivated', $staff);

            return new UserResource($staff);
        });
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?User $existing = null): array
    {
        $request->merge([
            'phone' => Phone::normalize($request->input('phone')) ?? $request->input('phone'),
        ]);

        return $request->validate([
            'name' => ['required', 'string', 'max:100'],
            // The phone number is how the person signs in.
            'phone' => ['required', 'string', 'regex:/^254[17]\d{8}$/', Rule::unique('users', 'phone')->ignore($existing)],
            'role' => ['required', 'string', Rule::exists('roles', 'key')],
            // A temporary PIN; the person chooses their own on first sign-in.
            'pin' => $existing ? ['prohibited'] : ['required', 'string', new Pin],
        ], [
            'phone.regex' => 'Enter a Kenyan mobile number like 0712 345 678.',
            'phone.unique' => 'Another account already uses this phone number.',
        ]);
    }

    /** Ordinary owners cannot change the superadmin account. */
    private function guardTarget(User $actor, User $target): void
    {
        if ($target->is_superadmin && ! $actor->is_superadmin) {
            abort(403, 'Only the superadmin can change this account.');
        }
    }

    private function ensureAnotherOwner(User $leaving): void
    {
        $others = User::where('role', Role::Owner->value)->where('active', true)
            ->whereKeyNot($leaving->id)->lockForUpdate()->pluck('id')->count(); // FOR UPDATE cannot wrap COUNT() in Postgres
        if ($others === 0) {
            throw ValidationException::withMessages(['role' => 'The shop must keep at least one active owner.']);
        }
    }
}
