<?php

namespace Tests\Feature;

use App\Models\Common\ExchangeRate;
use App\Models\Master\Finance\Currency;
use App\Models\System\Auth\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class BankIndonesiaExchangeRateSyncTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::create([
            'username' => 'exchange.rate.admin',
            'name' => 'Exchange Rate Admin',
            'email' => 'exchange-rate-admin@geniusone.com',
            'password' => Hash::make('secret123'),
            'role' => User::ROLE_ADMIN,
            'status' => 1,
        ]);
    }

    public function test_it_syncs_latest_bi_rates_and_updates_existing_rows_on_repeat(): void
    {
        Http::fake([
            'www.bi.go.id/biwebservice/wskursbi.asmx/getSubKursAsing1' => Http::response($this->dataSet([
                ['AED', '1.00', '4878.16', '5150.71', '2026-12-07T00:00:00+07:00'],
            ])),
            'www.bi.go.id/biwebservice/wskursbi.asmx/getSubKursAsing4*' => Http::response($this->dataSet([
                ['USD', '1.00', '17917.00', '18917.00', '2026-12-07T00:00:00+07:00'],
                ['JPY', '100.00', '11132.03', '11756.26', '2026-12-07T00:00:00+07:00'],
            ])),
        ]);

        $this->actingAs($this->user, 'web')
            ->postJson('/api/dashboard/exchange-rates/sync')
            ->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.rate_date', '2026-12-07')
            ->assertJsonPath('data.count', 2);

        $jpy = Currency::where('name', 'JPY')->firstOrFail();
        $jpyRate = ExchangeRate::where('currencies_id', $jpy->id)->firstOrFail();
        $this->assertEqualsWithDelta(111.3203, (float) $jpyRate->buy_rate, 0.0001);
        $this->assertEqualsWithDelta(117.5626, (float) $jpyRate->sell_rate, 0.0001);
        $this->assertEqualsWithDelta(114.4415, (float) $jpyRate->middle_rate, 0.0001);
        $this->assertSame('Bank Indonesia wsKursBI', $jpyRate->source);

        $this->actingAs($this->user, 'web')
            ->postJson('/api/dashboard/exchange-rates/sync')
            ->assertOk()
            ->assertJsonPath('data.count', 2);

        $this->assertSame(2, ExchangeRate::count());
        Http::assertSent(function (Request $request): bool {
            return str_ends_with($request->url(), '/getSubKursAsing4?startdate=2026-12-07');
        });
    }

    public function test_it_reports_bank_indonesia_service_failures_without_claiming_success(): void
    {
        Http::fake([
            'www.bi.go.id/biwebservice/wskursbi.asmx/getSubKursAsing1' => Http::response('Unavailable', 503),
        ]);

        $this->actingAs($this->user, 'web')
            ->postJson('/api/dashboard/exchange-rates/sync')
            ->assertStatus(502)
            ->assertJsonPath('status', 'error');

        $this->assertSame(0, ExchangeRate::count());
    }

    private function dataSet(array $rates): string
    {
        $rows = '';
        foreach ($rates as [$code, $unit, $buy, $sell, $date]) {
            $rows .= "<Table><mts_subkursasing>{$code}</mts_subkursasing><nil_subkursasing>{$unit}</nil_subkursasing><beli_subkursasing>{$buy}</beli_subkursasing><jual_subkursasing>{$sell}</jual_subkursasing><tgl_subkursasing>{$date}</tgl_subkursasing></Table>";
        }

        return "<DataSet>{$rows}</DataSet>";
    }
}
