<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Staff sign in with their phone number and a 4-digit PIN, like M-Pesa. The phone number
 * becomes the account, so it is required and usernames go. The hashed PIN lives in the
 * `password` column, which is what Laravel's auth reads.
 */
return new class extends Migration
{
    public function up(): void
    {
        $withoutPhone = DB::table('users')->whereNull('phone')->pluck('name');
        if ($withoutPhone->isNotEmpty()) {
            throw new RuntimeException(
                'Every account needs a phone number before switching to phone + PIN sign-in. Add one for: '.$withoutPhone->implode(', ')
            );
        }

        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['username']);
            $table->dropColumn('username');
            $table->string('phone', 15)->nullable(false)->change();
            $table->renameColumn('must_change_password', 'must_change_pin');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->renameColumn('must_change_pin', 'must_change_password');
            $table->string('phone', 15)->nullable()->change();
            $table->string('username')->nullable()->unique();
        });
        DB::table('users')->update(['username' => DB::raw('phone')]);
    }
};
