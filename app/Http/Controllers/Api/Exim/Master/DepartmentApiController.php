<?php

namespace App\Http\Controllers\Api\Exim\Master;

use App\Http\Controllers\Controller;
use App\Models\Master\Organization\Department;
use App\Models\Master\Organization\Section;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DepartmentApiController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Department::with(['unit', 'warehouse']);

        if ($search = $request->query('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        $perPage = min(max((int) $request->query('per_page', 10), 1), 500);
        $records = $query->latest('id')->paginate($perPage);

        return response()->json([
            'data' => $records->items(),
            'meta' => [
                'current_page' => $records->currentPage(),
                'last_page' => $records->lastPage(),
                'per_page' => $records->perPage(),
                'total' => $records->total(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        if ($request->has('warehouse_id') && ! $request->has('warehouses_id')) {
            $request->merge(['warehouses_id' => $request->input('warehouse_id')]);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:45|unique:departments,name',
            'units_id' => 'nullable|exists:units,id',
            'warehouses_id' => 'nullable|integer|exists:warehouses,id',
            'status' => 'nullable|integer',
        ]);

        $record = Department::create($validated);
        \App\Http\Controllers\Api\Common\SystemContextApiController::forgetLookupsCache();

        return response()->json([
            'message' => 'Department created successfully',
            'data' => $record->load(['unit', 'warehouse']),
        ], 201);
    }

    public function show(int $id): JsonResponse
    {
        $record = Department::with(['unit', 'warehouse'])->findOrFail($id);

        return response()->json(['data' => $record]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $record = Department::findOrFail($id);

        if ($request->has('warehouse_id') && ! $request->has('warehouses_id')) {
            $request->merge(['warehouses_id' => $request->input('warehouse_id')]);
        }

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:45|unique:departments,name,'.$id,
            'units_id' => 'nullable|exists:units,id',
            'warehouses_id' => 'nullable|integer|exists:warehouses,id',
            'status' => 'nullable|integer',
        ]);

        $record->update($validated);
        \App\Http\Controllers\Api\Common\SystemContextApiController::forgetLookupsCache();

        return response()->json([
            'message' => 'Department updated successfully',
            'data' => $record->load(['unit', 'warehouse']),
        ]);
    }

    public function destroy(int $id): JsonResponse
    {
        $record = Department::findOrFail($id);
        $record->delete();
        \App\Http\Controllers\Api\Common\SystemContextApiController::forgetLookupsCache();

        return response()->json(['message' => 'Department deleted successfully']);
    }

    public function toggleStatus(int $id): JsonResponse
    {
        $record = Department::findOrFail($id);
        $record->status = (int) $record->status === 1 ? 0 : 1;
        $record->save();
        \App\Http\Controllers\Api\Common\SystemContextApiController::forgetLookupsCache();

        return response()->json([
            'message' => 'Department status updated successfully',
            'data' => $record->load(['unit', 'warehouse']),
        ]);
    }

    /**
     * List sections under departments.
     */
    public function sections(Request $request): JsonResponse
    {
        $query = Section::query();

        if ($search = $request->query('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        $perPage = min(max((int) $request->query('per_page', 100), 1), 500);
        $records = $query->latest('id')->paginate($perPage);

        return response()->json([
            'data' => $records->items(),
            'meta' => [
                'current_page' => $records->currentPage(),
                'last_page' => $records->lastPage(),
                'per_page' => $records->perPage(),
                'total' => $records->total(),
            ],
        ]);
    }

    public function storeSection(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:45|unique:sections,name',
            'status' => 'nullable|integer',
        ]);

        $record = Section::create($validated);
        \App\Http\Controllers\Api\Common\SystemContextApiController::forgetLookupsCache();

        return response()->json([
            'message' => 'Section created successfully',
            'data' => $record,
        ], 201);
    }

    public function updateSection(Request $request, int $id): JsonResponse
    {
        $record = Section::findOrFail($id);

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:45|unique:sections,name,'.$id,
            'status' => 'nullable|integer',
        ]);

        $record->update($validated);
        \App\Http\Controllers\Api\Common\SystemContextApiController::forgetLookupsCache();

        return response()->json([
            'message' => 'Section updated successfully',
            'data' => $record,
        ]);
    }

    public function toggleSectionStatus(int $id): JsonResponse
    {
        $record = Section::findOrFail($id);
        $record->status = (int) $record->status === 1 ? 0 : 1;
        $record->save();
        \App\Http\Controllers\Api\Common\SystemContextApiController::forgetLookupsCache();

        return response()->json([
            'message' => 'Section status updated successfully',
            'data' => $record,
        ]);
    }

    public function destroySection(int $id): JsonResponse
    {
        $record = Section::findOrFail($id);
        $record->delete();
        \App\Http\Controllers\Api\Common\SystemContextApiController::forgetLookupsCache();

        return response()->json(['message' => 'Section deleted successfully']);
    }
}
