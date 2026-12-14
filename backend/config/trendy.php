<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Bootstrap superadmin
    |--------------------------------------------------------------------------
    |
    | The superadmin that is created automatically on deploy. docker/entrypoint.sh
    | runs `php artisan trendy:ensure-superadmin` on every start, so a fresh
    | database is never left without an oversight account. The superadmin signs in
    | with this phone number and 4-digit PIN. Leave either empty to skip it.
    |
    */

    'superadmin' => [
        'name' => env('SUPERADMIN_NAME', 'Super Admin'),
        'phone' => env('SUPERADMIN_PHONE'),
        'pin' => env('SUPERADMIN_PIN'),
    ],

];
