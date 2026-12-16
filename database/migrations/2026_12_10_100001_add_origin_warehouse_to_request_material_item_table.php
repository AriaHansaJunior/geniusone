<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('request_material_item') && ! Schema::hasColumn('request_material_item', 'origin_warehouses_id')) {
            Schema::table('request_material_item', function (Blueprint $table) {
                $table->foreignId('origin_warehouses_id')
                    ->nullable()
                    ->after('request_material_id')
                    ->constrained('warehouses')
                    ->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('request_material_item') && Schema::hasColumn('request_material_item', 'origin_warehouses_id')) {
            Schema::table('request_material_item', function (Blueprint $table) {
                $table->dropConstrainedForeignId('origin_warehouses_id');
            });
        }
    }
};
