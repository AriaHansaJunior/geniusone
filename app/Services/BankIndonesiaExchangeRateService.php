<?php

namespace App\Services;

use Carbon\Carbon;
use Carbon\Exceptions\InvalidFormatException;
use DOMDocument;
use DOMXPath;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

class BankIndonesiaExchangeRateService
{
    public function fetchLatestRates(): array
    {
        $latest = $this->fetchDataSet('getSubKursAsing1');
        if ($latest === []) {
            throw new BankIndonesiaExchangeRateException('Bank Indonesia returned no latest exchange-rate date.');
        }

        $rates = $this->fetchDataSet('getSubKursAsing4', [
            'startdate' => $latest[0]['rate_date'],
        ]);
        if ($rates === []) {
            throw new BankIndonesiaExchangeRateException('Bank Indonesia returned no exchange rates for its latest date.');
        }

        return $rates;
    }

    private function fetchDataSet(string $operation, array $parameters = []): array
    {
        $baseUrl = rtrim((string) config('services.bi_exchange_rates.url'), '/');

        try {
            $response = Http::accept('text/xml')
                ->withUserAgent('GeniusOne/1.0')
                ->timeout(15)
                ->get("{$baseUrl}/{$operation}", $parameters);
        } catch (ConnectionException $exception) {
            throw new BankIndonesiaExchangeRateException('Unable to connect to the Bank Indonesia exchange-rate service.', previous: $exception);
        }

        if (! $response->successful()) {
            throw new BankIndonesiaExchangeRateException("Bank Indonesia exchange-rate service returned HTTP {$response->status()}.");
        }

        return $this->parseRates($response->body());
    }

    private function parseRates(string $xml): array
    {
        $previousErrorMode = libxml_use_internal_errors(true);
        $document = new DOMDocument;

        try {
            $loaded = $document->loadXML($xml, LIBXML_NONET | LIBXML_NOBLANKS);
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previousErrorMode);
        }

        if (! $loaded) {
            throw new BankIndonesiaExchangeRateException('Bank Indonesia returned an invalid XML response.');
        }

        $xpath = new DOMXPath($document);
        $rows = $xpath->query('//*[local-name()="Table"]');
        if ($rows === false) {
            throw new BankIndonesiaExchangeRateException('Bank Indonesia XML response does not contain exchange-rate rows.');
        }

        $rates = [];
        foreach ($rows as $row) {
            $rate = [];
            foreach (['mts_subkursasing', 'nil_subkursasing', 'beli_subkursasing', 'jual_subkursasing', 'tgl_subkursasing'] as $field) {
                $nodes = $xpath->query('./*[local-name()="'.$field.'"]', $row);
                $rate[$field] = trim($nodes?->item(0)?->textContent ?? '');
            }

            $code = strtoupper($rate['mts_subkursasing']);
            $unit = (float) $rate['nil_subkursasing'];
            $buy = (float) $rate['beli_subkursasing'];
            $sell = (float) $rate['jual_subkursasing'];

            if (! preg_match('/^[A-Z]{3}$/', $code) || $unit <= 0 || $buy <= 0 || $sell <= 0 || $rate['tgl_subkursasing'] === '') {
                throw new BankIndonesiaExchangeRateException('Bank Indonesia returned an incomplete or invalid exchange-rate row.');
            }

            try {
                $rateDate = Carbon::parse($rate['tgl_subkursasing'])->toDateString();
            } catch (InvalidFormatException $exception) {
                throw new BankIndonesiaExchangeRateException('Bank Indonesia returned an invalid exchange-rate date.', previous: $exception);
            }

            $rates[] = [
                'currency_code' => $code,
                'rate_date' => $rateDate,
                'buy_rate' => $buy / $unit,
                'sell_rate' => $sell / $unit,
                'middle_rate' => (($buy + $sell) / 2) / $unit,
            ];
        }

        return $rates;
    }
}
