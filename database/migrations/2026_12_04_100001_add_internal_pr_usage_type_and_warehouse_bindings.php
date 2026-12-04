<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('items')) {
            Schema::table('items', function (Blueprint $table) {
                if (! Schema::hasColumn('items', 'warehouses_id')) {
                    $table->foreignId('warehouses_id')
                        ->nullable()
                        ->after('facilities_id')
                        ->constrained('warehouses')
                        ->nullOnDelete();
                }

                if (! Schema::hasColumn('items', 'usage_type')) {
                    $table->string('usage_type', 20)
                        ->default('PRODUCTION')
                        ->after('item_types_id')
                        ->index();
                }
            });

            DB::table('items')
                ->whereNull('usage_type')
                ->update(['usage_type' => 'PRODUCTION']);
        }

        if (Schema::hasTable('departments')) {
            Schema::table('departments', function (Blueprint $table) {
                if (! Schema::hasColumn('departments', 'warehouses_id')) {
                    $table->foreignId('warehouses_id')
                        ->nullable()
                        ->after('units_id')
                        ->constrained('warehouses')
                        ->nullOnDelete();
                }
            });
        }

        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table) {
                if (! Schema::hasColumn('users', 'warehouses_id')) {
                    $table->foreignId('warehouses_id')
                        ->nullable()
                        ->after('departments_id')
                        ->constrained('warehouses')
                        ->nullOnDelete();
                }
            });
        }

        if (Schema::hasTable('purchase_requisitions')) {
            Schema::table('purchase_requisitions', function (Blueprint $table) {
                if (! Schema::hasColumn('purchase_requisitions', 'pr_category')) {
                    $table->string('pr_category', 20)
                        ->default('STANDARD')
                        ->after('pr_number')
                        ->index();
                }

                if (! Schema::hasColumn('purchase_requisitions', 'is_internal')) {
                    $table->boolean('is_internal')
                        ->default(false)
                        ->after('pr_category')
                        ->index();
                }

                if (! Schema::hasColumn('purchase_requisitions', 'purpose_label')) {
                    $table->string('purpose_label', 120)
                        ->nullable()
                        ->after('is_internal');
                }
            });

            DB::table('purchase_requisitions')
                ->whereNull('pr_category')
                ->update(['pr_category' => 'STANDARD']);
        }

        if (Schema::hasTable('purchase_requisitions_has_items')) {
            Schema::table('purchase_requisitions_has_items', function (Blueprint $table) {
                if (! Schema::hasColumn('purchase_requisitions_has_items', 'usage_type')) {
                    $table->string('usage_type', 20)
                        ->default('PRODUCTION')
                        ->after('items_id')
                        ->index();
                }

                if (! Schema::hasColumn('purchase_requisitions_has_items', 'is_production')) {
                    $table->boolean('is_production')
                        ->default(true)
                        ->after('usage_type');
                }
            });

            DB::table('purchase_requisitions_has_items')
                ->whereNull('usage_type')
                ->update(['usage_type' => 'PRODUCTION', 'is_production' => true]);
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('purchase_requisitions_has_items')) {
            Schema::table('purchase_requisitions_has_items', function (Blueprint $table) {
                if (Schema::hasColumn('purchase_requisitions_has_items', 'is_production')) {
                    $table->dropColumn('is_production');
                }
                if (Schema::hasColumn('purchase_requisitions_has_items', 'usage_type')) {
                    $table->dropIndex(['usage_type']);
                    $table->dropColumn('usage_type');
                }
            });
        }

        if (Schema::hasTable('purchase_requisitions')) {
            Schema::table('purchase_requisitions', function (Blueprint $table) {
                if (Schema::hasColumn('purchase_requisitions', 'purpose_label')) {
                    $table->dropColumn('purpose_label');
                }
                if (Schema::hasColumn('purchase_requisitions', 'is_internal')) {
                    $table->dropIndex(['is_internal']);
                    $table->dropColumn('is_internal');
                }
                if (Schema::hasColumn('purchase_requisitions', 'pr_category')) {
                    $table->dropIndex(['pr_category']);
                    $table->dropColumn('pr_category');
                }
            });
        }

        if (Schema::hasTable('users') && Schema::hasColumn('users', 'warehouses_id')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropConstrainedForeignId('warehouses_id');
            });
        }

        if (Schema::hasTable('departments') && Schema::hasColumn('departments', 'warehouses_id')) {
            Schema::table('departments', function (Blueprint $table) {
                $table->dropConstrainedForeignId('warehouses_id');
            });
        }

        if (Schema::hasTable('items')) {
            Schema::table('items', function (Blueprint $table) {
                if (Schema::hasColumn('items', 'usage_type')) {
                    $table->dropIndex(['usage_type']);
                    $table->dropColumn('usage_type');
                }
                if (Schema::hasColumn('items', 'warehouses_id')) {
                    $table->dropConstrainedForeignId('warehouses_id');
                }
            });
        }
    }
};
