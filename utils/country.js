const PhoneValidator = require('./phonevalidator.js');
const phoneValidator = new PhoneValidator();

const countryCodeToTimezone = {
    '1809': 'America/Santo_Domingo',
    '1829': 'America/Santo_Domingo',
    '1849': 'America/Santo_Domingo',
    '1': 'America/New_York',            // TODO: precisar por area code (US/CA)
    '91': 'Asia/Kolkata',
    '44': 'Europe/London',
    '81': 'Asia/Tokyo',
    '86': 'Asia/Shanghai',
    '33': 'Europe/Paris',
    '49': 'Europe/Berlin',
    '7': 'Europe/Moscow',
    '61': 'Australia/Sydney',
    '55': 'America/Sao_Paulo',
    '92': 'Asia/Karachi',
    '20': 'Africa/Cairo',
    '90': 'Europe/Istanbul',
    '39': 'Europe/Rome',
    '34': 'Europe/Madrid',
    '82': 'Asia/Seoul',
    '65': 'Asia/Singapore',
    '60': 'Asia/Kuala_Lumpur',
    '63': 'Asia/Manila',
    '66': 'Asia/Bangkok',
    '84': 'Asia/Ho_Chi_Minh',
    '62': 'Asia/Jakarta',
    '971': 'Asia/Dubai',
    '966': 'Asia/Riyadh',
    '973': 'Asia/Bahrain',
    '968': 'Asia/Muscat',
    '974': 'Asia/Qatar',
    '965': 'Asia/Kuwait',
    '98': 'Asia/Tehran',
    '93': 'Asia/Kabul',
    '880': 'Asia/Dhaka',
    '94': 'Asia/Colombo',
    '977': 'Asia/Kathmandu',
    '975': 'Asia/Thimphu',
    '95': 'Asia/Yangon',
    '856': 'Asia/Vientiane',
    '853': 'Asia/Macau',
    '852': 'Asia/Hong_Kong',
    '886': 'Asia/Taipei',
    '850': 'Asia/Pyongyang',
    '672': 'Australia/Christmas',
    '358': 'Europe/Helsinki',
    '46': 'Europe/Stockholm',
    '47': 'Europe/Oslo',
    '45': 'Europe/Copenhagen',
    '31': 'Europe/Amsterdam',
    '32': 'Europe/Brussels',
    '41': 'Europe/Zurich',
    '43': 'Europe/Vienna',
    '36': 'Europe/Budapest',
    '48': 'Europe/Warsaw',
    '420': 'Europe/Prague',
    '381': 'Europe/Belgrade',
    '385': 'Europe/Zagreb',
    '351': 'Europe/Lisbon',
    '353': 'Europe/Dublin',
    '30': 'Europe/Athens',
    '40': 'Europe/Bucharest',
    '370': 'Europe/Vilnius',
    '371': 'Europe/Riga',
    '372': 'Europe/Tallinn',
    '52': 'America/Mexico_City',
    '54': 'America/Argentina/Buenos_Aires',
    '56': 'America/Santiago',
    '57': 'America/Bogota',
    '58': 'America/Caracas',
    '51': 'America/Lima',
    '593': 'America/Guayaquil',
    '507': 'America/Panama',
    '506': 'America/Costa_Rica',
    '502': 'America/Guatemala',
    '504': 'America/Tegucigalpa',
    '503': 'America/El_Salvador',
    '505': 'America/Managua',
    '27': 'Africa/Johannesburg',
    '234': 'Africa/Lagos',
    '225': 'Africa/Abidjan',
    '254': 'Africa/Nairobi',
    '212': 'Africa/Casablanca',
    '216': 'Africa/Tunis',
    '213': 'Africa/Algiers',
    '218': 'Africa/Tripoli',
    '220': 'Africa/Banjul',
    '221': 'Africa/Dakar',
    '233': 'Africa/Accra',
    '241': 'Africa/Libreville',
    '237': 'Africa/Douala',
    '257': 'Africa/Bujumbura',
    '250': 'Africa/Kigali',
    '263': 'Africa/Harare',
    '264': 'Africa/Windhoek',
    '267': 'Africa/Gaborone',
    '268': 'Africa/Mbabane',
    '354': 'Atlantic/Reykjavik',
    '64': 'Pacific/Auckland',
    '689': 'Pacific/Tahiti',
    '687': 'Pacific/Noumea',
    '682': 'Pacific/Rarotonga',
    '679': 'Pacific/Fiji',
    '685': 'Pacific/Apia',
    '686': 'Pacific/Tarawa',
    '691': 'Pacific/Pohnpei',
    '692': 'Pacific/Majuro'
};

// Precalcular códigos ordenados por longitud DESC (una sola vez)
const SORTED_COUNTRY_CODES = Object.keys(countryCodeToTimezone)
    .sort((a, b) => b.length - a.length);

const regionNames = new Intl.DisplayNames(["es"], { type: "region" });

// ✨ COMPLETADO: ahora cubre todas las zonas horarias del mapa principal
const timezoneToISO = {
    // América
    'America/Santo_Domingo': 'DO',
    'America/Mexico_City': 'MX',
    'America/Argentina/Buenos_Aires': 'AR',
    'America/Bogota': 'CO',
    'America/Santiago': 'CL',
    'America/Lima': 'PE',
    'America/Caracas': 'VE',
    'America/Sao_Paulo': 'BR',
    'America/New_York': 'US',
    'America/Guayaquil': 'EC',
    'America/Panama': 'PA',
    'America/Costa_Rica': 'CR',
    'America/Guatemala': 'GT',
    'America/Tegucigalpa': 'HN',
    'America/El_Salvador': 'SV',
    'America/Managua': 'NI',
    'America/Puerto_Rico': 'PR',
    'America/Montevideo': 'UY',

    // Europa
    'Europe/Madrid': 'ES',
    'Europe/London': 'GB',
    'Europe/Paris': 'FR',
    'Europe/Berlin': 'DE',
    'Europe/Rome': 'IT',
    'Europe/Lisbon': 'PT',
    'Europe/Moscow': 'RU',
    'Europe/Helsinki': 'FI',
    'Europe/Stockholm': 'SE',
    'Europe/Oslo': 'NO',
    'Europe/Copenhagen': 'DK',
    'Europe/Amsterdam': 'NL',
    'Europe/Brussels': 'BE',
    'Europe/Zurich': 'CH',
    'Europe/Vienna': 'AT',
    'Europe/Budapest': 'HU',
    'Europe/Warsaw': 'PL',
    'Europe/Prague': 'CZ',
    'Europe/Belgrade': 'RS',
    'Europe/Zagreb': 'HR',
    'Europe/Dublin': 'IE',
    'Europe/Athens': 'GR',
    'Europe/Bucharest': 'RO',
    'Europe/Vilnius': 'LT',
    'Europe/Riga': 'LV',
    'Europe/Tallinn': 'EE',
    'Europe/Istanbul': 'TR',

    // Asia
    'Asia/Tokyo': 'JP',
    'Asia/Shanghai': 'CN',
    'Asia/Seoul': 'KR',
    'Asia/Kolkata': 'IN',
    'Asia/Dubai': 'AE',
    'Asia/Karachi': 'PK',
    'Asia/Kuala_Lumpur': 'MY',
    'Asia/Manila': 'PH',
    'Asia/Bangkok': 'TH',
    'Asia/Ho_Chi_Minh': 'VN',
    'Asia/Jakarta': 'ID',
    'Asia/Riyadh': 'SA',
    'Asia/Bahrain': 'BH',
    'Asia/Muscat': 'OM',
    'Asia/Qatar': 'QA',
    'Asia/Kuwait': 'KW',
    'Asia/Tehran': 'IR',
    'Asia/Kabul': 'AF',
    'Asia/Dhaka': 'BD',
    'Asia/Colombo': 'LK',
    'Asia/Kathmandu': 'NP',
    'Asia/Thimphu': 'BT',
    'Asia/Yangon': 'MM',
    'Asia/Vientiane': 'LA',
    'Asia/Macau': 'MO',
    'Asia/Hong_Kong': 'HK',
    'Asia/Taipei': 'TW',
    'Asia/Pyongyang': 'KP',
    'Asia/Singapore': 'SG',

    // África
    'Africa/Cairo': 'EG',
    'Africa/Johannesburg': 'ZA',
    'Africa/Lagos': 'NG',
    'Africa/Abidjan': 'CI',
    'Africa/Nairobi': 'KE',
    'Africa/Casablanca': 'MA',
    'Africa/Tunis': 'TN',
    'Africa/Algiers': 'DZ',
    'Africa/Tripoli': 'LY',
    'Africa/Banjul': 'GM',
    'Africa/Dakar': 'SN',
    'Africa/Accra': 'GH',
    'Africa/Libreville': 'GA',
    'Africa/Douala': 'CM',
    'Africa/Bujumbura': 'BI',
    'Africa/Kigali': 'RW',
    'Africa/Harare': 'ZW',
    'Africa/Windhoek': 'NA',
    'Africa/Gaborone': 'BW',
    'Africa/Mbabane': 'SZ',

    // Oceanía / Atlántico
    'Australia/Sydney': 'AU',
    'Australia/Christmas': 'CX',
    'Pacific/Auckland': 'NZ',
    'Pacific/Tahiti': 'PF',
    'Pacific/Noumea': 'NC',
    'Pacific/Rarotonga': 'CK',
    'Pacific/Fiji': 'FJ',
    'Pacific/Apia': 'WS',
    'Pacific/Tarawa': 'KI',
    'Pacific/Pohnpei': 'FM',
    'Pacific/Majuro': 'MH',
    'Atlantic/Reykjavik': 'IS'
};

/**
 * Resuelve un identifier (JID, número o LID) a dígitos de teléfono.
 * Si es un @lid, intenta detectar si esconde un número real con PhoneValidator.
 */
function resolvePhoneDigits(identifier) {
    const raw = String(identifier ?? "");
    const user = raw.split("@")[0].split(":")[0];

    if (raw.endsWith("@lid")) {
        const detection = phoneValidator.detectPhoneInLid(user);
        if (detection.isPhone) {
            return { digits: detection.phoneNumber, isRealLid: false };
        }
        return { digits: null, isRealLid: true };
    }

    const digits = user.replace(/\D/g, "");
    return { digits, isRealLid: false };
}

/**
 * Busca la zona horaria por prefijo de país (el match más largo gana).
 */
function findTimezone(digits) {
    if (!digits) return null;
    for (const code of SORTED_COUNTRY_CODES) {
        if (digits.startsWith(code)) return countryCodeToTimezone[code];
    }
    return null;
}

/**
 * Devuelve { name, emoji, number } a partir de un JID / número / LID.
 */
function getCountryInfo(identifier = "") {
    const { digits, isRealLid } = resolvePhoneDigits(identifier);

    const fallback = {
        name: "No disponible",
        emoji: "",
        number: isRealLid ? "-" : (digits || "-")
    };

    if (isRealLid) return fallback;
    if (!digits || digits.length < 8) return fallback;

    const timezone = findTimezone(digits);
    if (!timezone) return fallback;

    const isoCode = timezoneToISO[timezone];
    if (!isoCode) {
        return { name: "Desconocido", emoji: "", number: digits };
    }

    try {
        const emoji = String.fromCodePoint(
            ...isoCode.toUpperCase().split("").map((c) => 127397 + c.charCodeAt(0))
        );
        return {
            name: regionNames.of(isoCode) || "Desconocido",
            emoji,
            number: digits
        };
    } catch {
        return { name: "Desconocido", emoji: "", number: digits };
    }
}

/**
 * Devuelve la hora actual en la zona horaria del JID.
 * @param {string} jid
 * @param {string|null} fallbackTimezone - zona horaria a usar si no se puede resolver (default: null → error)
 */
function getTimeByJid(jid, fallbackTimezone = null) {
    try {
        const raw = String(jid ?? "");
        const { digits, isRealLid } = resolvePhoneDigits(raw);

        if (isRealLid) {
            return {
                date: '', time: '', timezone: null, hora24: null,
                error: 'LID sin país identificable'
            };
        }

        if (!digits) throw new Error('Invalid JID');

        const timezone = findTimezone(digits) || fallbackTimezone;
        if (!timezone) {
            return {
                date: '', time: '', timezone: null, hora24: null,
                error: 'No se pudo determinar zona horaria'
            };
        }

        const now = new Date();

        const hora24 = parseInt(
            now.toLocaleString("en-US", {
                timeZone: timezone,
                hour: "numeric",
                hourCycle: "h23"
            }),
            10
        );

        return {
            date: now.toLocaleDateString('es-ES', {
                timeZone: timezone,
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            }).replace(/\//g, '-'),
            time: now.toLocaleTimeString('es-ES', {
                timeZone: timezone,
                hour12: true,
                hour: '2-digit',
                minute: '2-digit',
                timeZoneName: 'short'
            }),
            timezone,
            hora24
        };
    } catch (error) {
        return {
            date: '', time: '', timezone: null, hora24: null,
            error: error.message
        };
    }
}

module.exports = {
    getCountryInfo,
    getTimeByJid
};