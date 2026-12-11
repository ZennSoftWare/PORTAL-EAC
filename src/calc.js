/* ============================================================
   EAC — ASTRO WORKSTATION
   Logika instrumen, parser, motion, partikel, dan persistensi.
   ============================================================ */

(() => {
    "use strict";

    /* ── Util ─────────────────────────────────────────────── */

    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

    const EASE = "cubic-bezier(.16, 1, .3, 1)";
    const EASE_FLUID = "cubic-bezier(.25, 1, .5, 1)";
    const EASE_SPRING = "cubic-bezier(.34, 1.56, .64, 1)";

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const G = 6.67430e-11;
    const C = 299792458;
    const PLANCK = 1.054571817e-34;
    const BOLTZMANN = 1.380649e-23;
    const SOLAR_MASS = 1.98847e30;
    const EARTH_MASS = 5.97237e24;
    const JUPITER_MASS = 1.89813e27;
    const EARTH_RADIUS = 6.371e6;
    const AU = 149597870700;
    const LIGHT_YEAR = 9.4607304725808e15;
    const PARSEC = 3.0856775814913673e16;
    const TNT = 4.184e9;

    const storage = {
        get(key, fallback = null) {
            try {
                const value = localStorage.getItem(key);
                return value === null ? fallback : value;
            } catch (error) {
                return fallback;
            }
        },
        set(key, value) {
            try {
                localStorage.setItem(key, value);
            } catch (error) { /* mode privat */ }
        },
        remove(key) {
            try {
                localStorage.removeItem(key);
            } catch (error) { /* mode privat */ }
        }
    };

    const escapeHTML = (value) => String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    const numberFrom = (value) => {
        if (typeof value === "number") return value;
        const normalized = String(value ?? "").trim().replace(",", ".");
        if (normalized === "") return NaN;
        return Number(normalized);
    };

    const requireNumber = (value, label) => {
        const number = numberFrom(value);
        if (!Number.isFinite(number)) throw new Error(`${label} harus berupa angka.`);
        return number;
    };

    const requirePositive = (value, label) => {
        const number = requireNumber(value, label);
        if (number <= 0) throw new Error(`${label} harus lebih besar dari nol.`);
        return number;
    };

    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

    /* ── Format angka ─────────────────────────────────────── */

    function fmt(value, sig = 8) {
        if (!Number.isFinite(value)) return "Error";
        if (Object.is(value, -0)) value = 0;
        if (value === 0) return "0";

        const absolute = Math.abs(value);
        if (absolute >= 1e9 || absolute < 1e-4) {
            let exponential = value.toExponential(Math.max(2, sig - 1));
            exponential = exponential.replace(/\.?0+e/, "e");
            return exponential;
        }

        const rounded = Number(value.toPrecision(sig));
        return rounded.toLocaleString("en-US", { maximumFractionDigits: 10 });
    }

    const fmtCompact = (value, sig = 6) => fmt(value, sig).replace(/,/g, "");

    function prettyExpression(expression) {
        return String(expression)
            .replace(/asin/g, "sin⁻¹")
            .replace(/acos/g, "cos⁻¹")
            .replace(/atan/g, "tan⁻¹")
            .replace(/sqrt/g, "√")
            .replace(/cbrt/g, "∛")
            .replace(/pi/g, "π")
            .replace(/tau/g, "τ")
            .replace(/phi/g, "φ")
            .replace(/ans/g, "Ans")
            .replace(/\*/g, "×")
            .replace(/\//g, "÷")
            .replace(/-/g, "−");
    }

    /* ── Data tata surya ──────────────────────────────────── */

    const PLANETS = [
        {
            id: "sun", name: "Matahari", type: "bintang", label: "Bintang",
            mass: 1.98847e30, radius: 6.957e8, gravity: 274.0, color: "#e4b96f"
        },
        {
            id: "mercury", name: "Merkurius", type: "planet", label: "Planet",
            mass: 3.3011e23, radius: 2.4397e6, gravity: 3.7, color: "#a8a29a"
        },
        {
            id: "venus", name: "Venus", type: "planet", label: "Planet",
            mass: 4.8675e24, radius: 6.0518e6, gravity: 8.87, color: "#d6b682"
        },
        {
            id: "earth", name: "Bumi", type: "planet", label: "Planet",
            mass: 5.97237e24, radius: 6.371e6, gravity: 9.807, color: "#7fa9c9"
        },
        {
            id: "moon", name: "Bulan", type: "satellite", label: "Satelit",
            mass: 7.342e22, radius: 1.7374e6, gravity: 1.62, color: "#a9a9a9"
        },
        {
            id: "mars", name: "Mars", type: "planet", label: "Planet",
            mass: 6.4171e23, radius: 3.3895e6, gravity: 3.71, color: "#c98068"
        },
        {
            id: "jupiter", name: "Jupiter", type: "planet", label: "Planet",
            mass: 1.8982e27, radius: 6.9911e7, gravity: 24.79, color: "#c8a98b"
        },
        {
            id: "saturn", name: "Saturnus", type: "planet", label: "Planet",
            mass: 5.6834e26, radius: 5.8232e7, gravity: 10.44, color: "#d8c18d"
        },
        {
            id: "uranus", name: "Uranus", type: "planet", label: "Planet",
            mass: 8.6810e25, radius: 2.5362e7, gravity: 8.69, color: "#8fbfc1"
        },
        {
            id: "neptune", name: "Neptunus", type: "planet", label: "Planet",
            mass: 1.02413e26, radius: 2.4622e7, gravity: 11.15, color: "#7189bd"
        },
        {
            id: "pluto", name: "Pluto", type: "dwarf", label: "Katai",
            mass: 1.303e22, radius: 1.1883e6, gravity: 0.62, color: "#a79685"
        }
    ];

    const PLANET_BY_ID = Object.fromEntries(PLANETS.map((planet) => [planet.id, planet]));

    /* ── Kamus satuan ─────────────────────────────────────── */

    const UNIT_CATEGORIES = {
        length: {
            label: "Panjang",
            units: [
                { id: "m", name: "Meter", symbol: "m", factor: 1 },
                { id: "km", name: "Kilometer", symbol: "km", factor: 1000 },
                { id: "cm", name: "Sentimeter", symbol: "cm", factor: 0.01 },
                { id: "mm", name: "Milimeter", symbol: "mm", factor: 0.001 },
                { id: "um", name: "Mikrometer", symbol: "µm", factor: 1e-6 },
                { id: "nm", name: "Nanometer", symbol: "nm", factor: 1e-9 },
                { id: "in", name: "Inci", symbol: "in", factor: 0.0254 },
                { id: "ft", name: "Kaki", symbol: "ft", factor: 0.3048 },
                { id: "yd", name: "Yard", symbol: "yd", factor: 0.9144 },
                { id: "mi", name: "Mil", symbol: "mi", factor: 1609.344 },
                { id: "nmi", name: "Mil laut", symbol: "nmi", factor: 1852 }
            ]
        },
        mass: {
            label: "Massa",
            units: [
                { id: "kg", name: "Kilogram", symbol: "kg", factor: 1 },
                { id: "g", name: "Gram", symbol: "g", factor: 0.001 },
                { id: "mg", name: "Miligram", symbol: "mg", factor: 1e-6 },
                { id: "t", name: "Ton metrik", symbol: "t", factor: 1000 },
                { id: "lb", name: "Pon", symbol: "lb", factor: 0.45359237 },
                { id: "oz", name: "Ons", symbol: "oz", factor: 0.028349523125 },
                { id: "st", name: "Stone", symbol: "st", factor: 6.35029318 },
                { id: "slug", name: "Slug", symbol: "slug", factor: 14.59390294 }
            ]
        },
        temp: {
            label: "Suhu",
            units: [
                {
                    id: "c", name: "Celsius", symbol: "°C",
                    toBase: (value) => value + 273.15,
                    fromBase: (value) => value - 273.15
                },
                {
                    id: "f", name: "Fahrenheit", symbol: "°F",
                    toBase: (value) => (value - 32) * 5 / 9 + 273.15,
                    fromBase: (value) => (value - 273.15) * 9 / 5 + 32
                },
                {
                    id: "k", name: "Kelvin", symbol: "K",
                    toBase: (value) => value,
                    fromBase: (value) => value
                },
                {
                    id: "r", name: "Rankine", symbol: "°R",
                    toBase: (value) => value * 5 / 9,
                    fromBase: (value) => value * 9 / 5
                }
            ]
        },
        speed: {
            label: "Kecepatan",
            units: [
                { id: "ms", name: "Meter/detik", symbol: "m/s", factor: 1 },
                { id: "kmh", name: "Kilometer/jam", symbol: "km/h", factor: 1 / 3.6 },
                { id: "mph", name: "Mil/jam", symbol: "mph", factor: 0.44704 },
                { id: "knot", name: "Knot", symbol: "kn", factor: 0.514444444 },
                { id: "fts", name: "Kaki/detik", symbol: "ft/s", factor: 0.3048 },
                { id: "mach", name: "Mach (permukaan laut)", symbol: "Ma", factor: 340.29 },
                { id: "c", name: "Kecepatan cahaya", symbol: "c", factor: C }
            ]
        },
        energy: {
            label: "Energi",
            units: [
                { id: "j", name: "Joule", symbol: "J", factor: 1 },
                { id: "kj", name: "Kilojoule", symbol: "kJ", factor: 1000 },
                { id: "cal", name: "Kalori", symbol: "cal", factor: 4.184 },
                { id: "kcal", name: "Kilokalori", symbol: "kcal", factor: 4184 },
                { id: "wh", name: "Watt-jam", symbol: "Wh", factor: 3600 },
                { id: "kwh", name: "Kilowatt-jam", symbol: "kWh", factor: 3.6e6 },
                { id: "ev", name: "Elektronvolt", symbol: "eV", factor: 1.602176634e-19 },
                { id: "kev", name: "Kiloelektronvolt", symbol: "keV", factor: 1.602176634e-16 },
                { id: "mev", name: "Megaelektronvolt", symbol: "MeV", factor: 1.602176634e-13 },
                { id: "erg", name: "Erg", symbol: "erg", factor: 1e-7 },
                { id: "btu", name: "BTU", symbol: "BTU", factor: 1055.05585262 }
            ]
        },
        power: {
            label: "Daya",
            units: [
                { id: "w", name: "Watt", symbol: "W", factor: 1 },
                { id: "kw", name: "Kilowatt", symbol: "kW", factor: 1000 },
                { id: "mw", name: "Megawatt", symbol: "MW", factor: 1e6 },
                { id: "gw", name: "Gigawatt", symbol: "GW", factor: 1e9 },
                { id: "hp", name: "Horsepower", symbol: "hp", factor: 745.699871582 },
                { id: "btuh", name: "BTU/jam", symbol: "BTU/h", factor: 0.29307107 }
            ]
        },
        pressure: {
            label: "Tekanan",
            units: [
                { id: "pa", name: "Pascal", symbol: "Pa", factor: 1 },
                { id: "kpa", name: "Kilopascal", symbol: "kPa", factor: 1000 },
                { id: "bar", name: "Bar", symbol: "bar", factor: 1e5 },
                { id: "atm", name: "Atmosfer", symbol: "atm", factor: 101325 },
                { id: "psi", name: "Pon/inci²", symbol: "psi", factor: 6894.757293168 },
                { id: "mmhg", name: "Milimeter merkuri", symbol: "mmHg", factor: 133.322387415 },
                { id: "torr", name: "Torr", symbol: "Torr", factor: 133.322368421 },
                { id: "inhg", name: "Inci merkuri", symbol: "inHg", factor: 3386.389 }
            ]
        },
        angle: {
            label: "Sudut",
            units: [
                { id: "deg", name: "Derajat", symbol: "°", factor: 1 },
                { id: "rad", name: "Radian", symbol: "rad", factor: 180 / Math.PI },
                { id: "grad", name: "Gradian", symbol: "grad", factor: 0.9 },
                { id: "turn", name: "Putaran", symbol: "turn", factor: 360 },
                { id: "arcmin", name: "Menit busur", symbol: "′", factor: 1 / 60 },
                { id: "arcsec", name: "Detik busur", symbol: "″", factor: 1 / 3600 }
            ]
        },
        time: {
            label: "Waktu",
            units: [
                { id: "s", name: "Detik", symbol: "s", factor: 1 },
                { id: "ms", name: "Milidetik", symbol: "ms", factor: 0.001 },
                { id: "min", name: "Menit", symbol: "min", factor: 60 },
                { id: "h", name: "Jam", symbol: "h", factor: 3600 },
                { id: "day", name: "Hari", symbol: "d", factor: 86400 },
                { id: "week", name: "Minggu", symbol: "wk", factor: 604800 },
                { id: "month", name: "Bulan rata-rata", symbol: "mo", factor: 2629800 },
                { id: "year", name: "Tahun Julian", symbol: "yr", factor: 31557600 },
                { id: "gyr", name: "Gigatahun", symbol: "Gyr", factor: 3.15576e16 }
            ]
        },
        volume: {
            label: "Volume",
            units: [
                { id: "m3", name: "Meter kubik", symbol: "m³", factor: 1 },
                { id: "l", name: "Liter", symbol: "L", factor: 0.001 },
                { id: "ml", name: "Mililiter", symbol: "mL", factor: 1e-6 },
                { id: "cm3", name: "Sentimeter kubik", symbol: "cm³", factor: 1e-6 },
                { id: "ft3", name: "Kaki kubik", symbol: "ft³", factor: 0.028316846592 },
                { id: "in3", name: "Inci kubik", symbol: "in³", factor: 1.6387064e-5 },
                { id: "gal", name: "Galon AS", symbol: "gal", factor: 0.003785411784 },
                { id: "qt", name: "Quart AS", symbol: "qt", factor: 0.000946352946 },
                { id: "pt", name: "Pint AS", symbol: "pt", factor: 0.000473176473 },
                { id: "cup", name: "Cangkir AS", symbol: "cup", factor: 0.0002365882365 },
                { id: "floz", name: "Fluid ounce AS", symbol: "fl oz", factor: 0.0000295735295625 }
            ]
        },
        area: {
            label: "Luas",
            units: [
                { id: "m2", name: "Meter persegi", symbol: "m²", factor: 1 },
                { id: "km2", name: "Kilometer persegi", symbol: "km²", factor: 1e6 },
                { id: "cm2", name: "Sentimeter persegi", symbol: "cm²", factor: 1e-4 },
                { id: "ha", name: "Hektare", symbol: "ha", factor: 10000 },
                { id: "acre", name: "Acre", symbol: "ac", factor: 4046.8564224 },
                { id: "ft2", name: "Kaki persegi", symbol: "ft²", factor: 0.09290304 },
                { id: "in2", name: "Inci persegi", symbol: "in²", factor: 0.00064516 },
                { id: "mi2", name: "Mil persegi", symbol: "mi²", factor: 2589988.110336 }
            ]
        },
        data: {
            label: "Data",
            units: [
                { id: "b", name: "Byte", symbol: "B", factor: 1 },
                { id: "kb", name: "Kilobyte", symbol: "KB", factor: 1e3 },
                { id: "mb", name: "Megabyte", symbol: "MB", factor: 1e6 },
                { id: "gb", name: "Gigabyte", symbol: "GB", factor: 1e9 },
                { id: "tb", name: "Terabyte", symbol: "TB", factor: 1e12 },
                { id: "kib", name: "Kibibyte", symbol: "KiB", factor: 1024 },
                { id: "mib", name: "Mebibyte", symbol: "MiB", factor: 1048576 },
                { id: "gib", name: "Gibibyte", symbol: "GiB", factor: 1073741824 },
                { id: "tib", name: "Tebibyte", symbol: "TiB", factor: 1099511627776 },
                { id: "bit", name: "Bit", symbol: "bit", factor: 0.125 }
            ]
        },
        astroDistance: {
            label: "Jarak astronomi",
            units: [
                { id: "km", name: "Kilometer", symbol: "km", factor: 1000 },
                { id: "au", name: "Satuan astronomi", symbol: "AU", factor: AU },
                { id: "ly", name: "Tahun cahaya", symbol: "ly", factor: LIGHT_YEAR },
                { id: "pc", name: "Parsek", symbol: "pc", factor: PARSEC },
                { id: "kpc", name: "Kiloparsek", symbol: "kpc", factor: PARSEC * 1e3 },
                { id: "mpc", name: "Megaparsek", symbol: "Mpc", factor: PARSEC * 1e6 },
                { id: "mly", name: "Juta tahun cahaya", symbol: "Mly", factor: LIGHT_YEAR * 1e6 }
            ]
        },
        astroMass: {
            label: "Massa langit",
            units: [
                { id: "kg", name: "Kilogram", symbol: "kg", factor: 1 },
                { id: "sun", name: "Massa Matahari", symbol: "M☉", factor: SOLAR_MASS },
                { id: "earth", name: "Massa Bumi", symbol: "M⊕", factor: EARTH_MASS },
                { id: "jupiter", name: "Massa Jupiter", symbol: "M♃", factor: JUPITER_MASS },
                { id: "moon", name: "Massa Bulan", symbol: "M☾", factor: 7.342e22 },
                { id: "t", name: "Ton metrik", symbol: "t", factor: 1000 }
            ]
        }
    };

    const UNIT_CATEGORY_IDS = Object.keys(UNIT_CATEGORIES);

    function unitToBase(category, unit, value) {
        return unit.toBase ? unit.toBase(value) : value * unit.factor;
    }

    function unitFromBase(category, unit, value) {
        return unit.fromBase ? unit.fromBase(value) : value / unit.factor;
    }

    function convertUnit(categoryId, fromId, toId, value) {
        const category = UNIT_CATEGORIES[categoryId];
        if (!category) throw new Error("Kategori satuan tidak dikenal.");
        const from = category.units.find((unit) => unit.id === fromId);
        const to = category.units.find((unit) => unit.id === toId);
        if (!from || !to) throw new Error("Satuan tidak dikenal.");
        const baseValue = unitToBase(category, from, value);
        return unitFromBase(category, to, baseValue);
    }

    /* ── Parser ekspresi ──────────────────────────────────── */

    const FUNCTIONS = {
        sin: (value, angle) => Math.sin(angle === "DEG" ? value * Math.PI / 180 : value),
        cos: (value, angle) => Math.cos(angle === "DEG" ? value * Math.PI / 180 : value),
        tan: (value, angle) => Math.tan(angle === "DEG" ? value * Math.PI / 180 : value),
        asin: (value, angle) => {
            if (value < -1 || value > 1) throw new Error("asin hanya menerima nilai −1 sampai 1.");
            const result = Math.asin(value);
            return angle === "DEG" ? result * 180 / Math.PI : result;
        },
        acos: (value, angle) => {
            if (value < -1 || value > 1) throw new Error("acos hanya menerima nilai −1 sampai 1.");
            const result = Math.acos(value);
            return angle === "DEG" ? result * 180 / Math.PI : result;
        },
        atan: (value, angle) => {
            const result = Math.atan(value);
            return angle === "DEG" ? result * 180 / Math.PI : result;
        },
        sinh: (value) => Math.sinh(value),
        cosh: (value) => Math.cosh(value),
        tanh: (value) => Math.tanh(value),
        ln: (value) => {
            if (value <= 0) throw new Error("ln membutuhkan nilai positif.");
            return Math.log(value);
        },
        log: (value) => {
            if (value <= 0) throw new Error("log membutuhkan nilai positif.");
            return Math.log10(value);
        },
        sqrt: (value) => {
            if (value < 0) throw new Error("Akar kuadrat dari bilangan negatif.");
            return Math.sqrt(value);
        },
        cbrt: (value) => Math.cbrt(value),
        abs: (value) => Math.abs(value),
        exp: (value) => Math.exp(value)
    };

    function tokenize(expression) {
        const source = String(expression)
            .replace(/×/g, "*")
            .replace(/÷/g, "/")
            .replace(/−/g, "-")
            .replace(/π/g, "pi")
            .replace(/τ/g, "tau")
            .replace(/φ/g, "phi")
            .replace(/\s+/g, "");

        const tokens = [];
        let index = 0;

        while (index < source.length) {
            const character = source[index];

            if (/[0-9.]/.test(character)) {
                const match = source.slice(index).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
                if (!match) throw new Error("Angka tidak valid.");
                tokens.push({ type: "number", value: parseFloat(match[0]) });
                index += match[0].length;
                continue;
            }

            if (/[a-zA-Z]/.test(character)) {
                const match = source.slice(index).match(/^[a-zA-Z]+/);
                tokens.push({ type: "name", value: match[0].toLowerCase() });
                index += match[0].length;
                continue;
            }

            if ("+-*/^()!%".includes(character)) {
                tokens.push({ type: "operator", value: character });
                index += 1;
                continue;
            }

            throw new Error(`Karakter tidak dikenal: ${character}`);
        }

        return tokens;
    }

    function factorial(value) {
        if (value < 0 || !Number.isInteger(value)) {
            throw new Error("Faktorial membutuhkan bilangan bulat non-negatif.");
        }
        if (value > 170) throw new Error("Faktorial terlalu besar.");
        let result = 1;
        for (let index = 2; index <= value; index += 1) result *= index;
        return result;
    }

    function evaluateExpression(expression, ansValue = 0, angle = "DEG") {
        const tokens = tokenize(expression);
        let position = 0;

        const peek = () => tokens[position];
        const consume = () => tokens[position++];

        const expect = (operator) => {
            const token = peek();
            if (!token || token.value !== operator) throw new Error(`Tanda ${operator} tidak lengkap.`);
            position += 1;
        };

        const startsPrimary = (token) => token && (
            token.type === "name" || token.value === "("
        );

        const parseExpression = () => {
            let value = parseTerm();
            while (peek() && (peek().value === "+" || peek().value === "-")) {
                const operator = consume().value;
                const right = parseTerm();
                value = operator === "+" ? value + right : value - right;
            }
            return value;
        };

        const parseTerm = () => {
            let value = parseUnary();
            while (peek()) {
                const token = peek();
                if (token.value === "*" || token.value === "/") {
                    position += 1;
                    const right = parseUnary();
                    value = token.value === "*" ? value * right : value / right;
                } else if (startsPrimary(token)) {
                    value *= parseUnary();
                } else {
                    break;
                }
            }
            return value;
        };

        const parseUnary = () => {
            const token = peek();
            if (token && (token.value === "+" || token.value === "-")) {
                position += 1;
                const value = parseUnary();
                return token.value === "-" ? -value : value;
            }
            return parsePower();
        };

        const parsePower = () => {
            const base = parsePostfix();
            if (peek() && peek().value === "^") {
                position += 1;
                const exponent = parseUnary();
                return base ** exponent;
            }
            return base;
        };

        const parsePostfix = () => {
            let value = parsePrimary();
            while (peek() && (peek().value === "!" || peek().value === "%")) {
                if (consume().value === "!") value = factorial(value);
                else value /= 100;
            }
            return value;
        };

        const parsePrimary = () => {
            const token = peek();
            if (!token) throw new Error("Ekspresi belum lengkap.");

            if (token.type === "number") {
                position += 1;
                return token.value;
            }

            if (token.type === "name") {
                position += 1;
                const name = token.value;

                if (name === "pi") return Math.PI;
                if (name === "tau") return Math.PI * 2;
                if (name === "phi") return (1 + Math.sqrt(5)) / 2;
                if (name === "e") return Math.E;
                if (name === "ans") return ansValue;

                if (FUNCTIONS[name]) {
                    let argument;
                    if (peek() && peek().value === "(") {
                        position += 1;
                        argument = parseExpression();
                        expect(")");
                    } else {
                        argument = parseUnary();
                    }
                    return FUNCTIONS[name](argument, angle);
                }

                throw new Error(`Fungsi tidak dikenal: ${name}`);
            }

            if (token.value === "(") {
                position += 1;
                const value = parseExpression();
                expect(")");
                return value;
            }

            throw new Error("Ekspresi tidak valid.");
        };

        const result = parseExpression();
        if (position < tokens.length) throw new Error("Ekspresi belum lengkap.");
        if (!Number.isFinite(result)) throw new Error("Hasil tidak terdefinisi.");
        return result;
    }

    /* ── Kalkulator ilmiah ────────────────────────────────── */

    const HISTORY_KEY = "eac-calc-history-v25";
    const ANGLE_KEY = "eac-calc-angle-v25";

    const calcState = {
        expr: "",
        ans: 0,
        lastResult: 0,
        lastEquation: "",
        justEvaluated: false,
        angle: storage.get(ANGLE_KEY) === "RAD" ? "RAD" : "DEG",
        second: false,
        memory: 0,
        hasMemory: false
    };

    let historyEntries = [];

    function calcElements() {
        return {
            expr: $("#calcExpr"),
            preview: $("#calcPreview"),
            result: $("#calcResult"),
            angleFlag: $("#calcAngle"),
            memoryFlag: $("#calcMemory"),
            angleButton: $("#angleBtn"),
            secondButton: $("#secondBtn"),
            badge: $("#consoleBadge"),
            exprWrap: $("#calcDisplay")
        };
    }

    function loadHistory() {
        try {
            const parsed = JSON.parse(storage.get(HISTORY_KEY, "[]"));
            historyEntries = Array.isArray(parsed) ? parsed.filter((entry) => entry && entry.expr) : [];
        } catch (error) {
            historyEntries = [];
        }
        if (historyEntries.length > 36) historyEntries = historyEntries.slice(0, 36);
        renderHistory();
    }

    function saveHistory() {
        storage.set(HISTORY_KEY, JSON.stringify(historyEntries.slice(0, 36)));
    }

    function renderHistory() {
        const list = $("#historyList");
        const empty = $("#historyEmpty");
        const count = $("#historyCount");
        if (!list || !empty || !count) return;

        list.innerHTML = historyEntries.map((entry, index) => `
            <li class="history-item" data-index="${index}" tabindex="0" role="button" aria-label="Gunakan kembali ${escapeHTML(prettyExpression(entry.expr))}">
                <span class="history-item__expr">${escapeHTML(prettyExpression(entry.expr))}</span>
                <span class="history-item__result">${escapeHTML(entry.display || fmt(Number(entry.raw), 10))}</span>
            </li>
        `).join("");

        const hasEntries = historyEntries.length > 0;
        empty.hidden = hasEntries;
        count.textContent = `${historyEntries.length} entri`;
    }

    function addHistory(expression, value) {
        const raw = String(value);
        const display = fmt(value, 10);
        const previous = historyEntries[0];
        if (previous && previous.expr === expression && previous.raw === raw) return;

        historyEntries.unshift({
            expr: expression,
            raw,
            display,
            at: Date.now()
        });
        historyEntries = historyEntries.slice(0, 36);
        saveHistory();
        renderHistory();
    }

    function setMemoryFlag() {
        const flag = $("#calcMemory");
        if (flag) flag.classList.toggle("is-off", !calcState.hasMemory);
    }

    function updateAngleUI() {
        const { angleFlag, angleButton, badge } = calcElements();
        if (angleFlag) angleFlag.textContent = calcState.angle;
        if (angleButton) angleButton.textContent = calcState.angle;
        if (badge) badge.textContent = `${calcState.angle} · 12 DIGIT`;
        storage.set(ANGLE_KEY, calcState.angle);
    }

    function updateSecondLabels() {
        const labels = {
            sin: calcState.second ? "sin⁻¹" : "sin",
            cos: calcState.second ? "cos⁻¹" : "cos",
            tan: calcState.second ? "tan⁻¹" : "tan",
            sqrt: calcState.second ? "∛" : "√"
        };

        Object.entries(labels).forEach(([action, label]) => {
            const button = $(`.key[data-calc="${action}"]`);
            if (button) button.textContent = label;
        });

        const secondButton = $("#secondBtn");
        if (secondButton) {
            secondButton.classList.toggle("is-active", calcState.second);
            secondButton.setAttribute("aria-pressed", String(calcState.second));
        }
    }

    function updatePreview() {
        const state = calcState;
        const { preview } = calcElements();
        if (!preview) return;

        if (state.justEvaluated || !state.expr.trim()) {
            preview.innerHTML = "&nbsp;";
            return;
        }

        try {
            const live = evaluateExpression(state.expr, state.ans, state.angle);
            preview.textContent = `= ${fmt(live, 10)}`;
        } catch (error) {
            preview.innerHTML = "&nbsp;";
        }
    }

    function paintCalculator() {
        const state = calcState;
        const { expr, result } = calcElements();
        if (expr) {
            if (state.justEvaluated) expr.textContent = prettyExpression(state.lastEquation) || "0";
            else expr.textContent = state.expr ? prettyExpression(state.expr) : "0";
        }
        if (result && !result.classList.contains("is-error")) {
            result.textContent = fmt(state.lastResult, 12);
            if (Number.isFinite(state.lastResult)) result.dataset.raw = String(state.lastResult);
        }
        updatePreview();
    }

    function commitCalculation() {
        const state = calcState;
        if (!state.expr.trim()) return;

        const source = state.expr;
        const { result } = calcElements();
        try {
            const value = evaluateExpression(source, state.ans, state.angle);
            state.ans = value;
            state.lastResult = value;
            state.lastEquation = source;
            state.justEvaluated = true;

            if (result) {
                result.textContent = fmt(value, 12);
                result.dataset.raw = String(value);
                result.classList.remove("is-error");
                result.removeAttribute("title");
            }

            addHistory(source, value);
            paintCalculator();
        } catch (error) {
            if (result) {
                result.textContent = "Error";
                delete result.dataset.raw;
                result.classList.add("is-error");
                result.title = error.message || "Ekspresi tidak valid";
            }
            state.justEvaluated = false;
            updatePreview();
        }
    }

    function clearCalculator() {
        const state = calcState;
        state.expr = "";
        state.lastEquation = "";
        state.justEvaluated = false;
        state.lastResult = 0;

        const { result } = calcElements();
        if (result) {
            result.textContent = "0";
            result.dataset.raw = "0";
            result.classList.remove("is-error");
            result.removeAttribute("title");
        }
        paintCalculator();
    }

    function deleteCalculatorCharacter() {
        const state = calcState;
        if (state.justEvaluated) {
            state.justEvaluated = false;
            state.lastEquation = "";
            state.expr = "";
        } else {
            state.expr = state.expr.slice(0, -1);
        }
        paintCalculator();
    }

    function currentCalculatorValue() {
        const state = calcState;
        if (state.expr.trim()) {
            try {
                return evaluateExpression(state.expr, state.ans, state.angle);
            } catch (error) {
                return null;
            }
        }
        return state.lastResult;
    }

    function pressCalculator(action) {
        const state = calcState;

        if (action === "=") {
            commitCalculation();
            return;
        }

        if (action === "ac") {
            clearCalculator();
            return;
        }

        if (action === "del") {
            deleteCalculatorCharacter();
            return;
        }

        if (action === "angle") {
            state.angle = state.angle === "DEG" ? "RAD" : "DEG";
            updateAngleUI();
            updatePreview();
            return;
        }

        if (action === "second") {
            state.second = !state.second;
            updateSecondLabels();
            return;
        }

        if (action === "mc") {
            state.memory = 0;
            state.hasMemory = false;
            setMemoryFlag();
            return;
        }

        if (action === "mr") {
            if (!state.hasMemory) return;
            state.justEvaluated = false;
            state.lastEquation = "";
            if (!state.expr || /[+\-*/^(]$/.test(state.expr)) {
                state.expr += String(state.memory);
            } else {
                state.expr += `*${state.memory}`;
            }
            paintCalculator();
            return;
        }

        if (action === "mplus" || action === "mminus") {
            const value = currentCalculatorValue();
            if (value === null) return;
            state.memory += action === "mplus" ? value : -value;
            state.hasMemory = true;
            setMemoryFlag();
            return;
        }

        const continueFromResult = ["+", "-", "*", "/", "^", "!", "%", "sq", "inv", "pow", "exp", "fact", "negate"];
        if (state.justEvaluated) {
            if (continueFromResult.includes(action)) {
                state.expr = String(state.lastResult);
            } else {
                state.expr = "";
            }
            state.lastEquation = "";
            state.justEvaluated = false;
        }

        let token = null;
        let usedSecond = false;

        switch (action) {
            case "sin":
                token = state.second ? "asin(" : "sin(";
                usedSecond = state.second;
                break;
            case "cos":
                token = state.second ? "acos(" : "cos(";
                usedSecond = state.second;
                break;
            case "tan":
                token = state.second ? "atan(" : "tan(";
                usedSecond = state.second;
                break;
            case "sqrt":
                token = state.second ? "cbrt(" : "sqrt(";
                usedSecond = state.second;
                break;
            case "cbrt":
                token = "cbrt(";
                break;
            case "sq":
                token = "^2";
                break;
            case "pow":
                token = "^";
                break;
            case "inv":
                token = "^(-1)";
                break;
            case "fact":
                token = "!";
                break;
            case "percent":
                token = "%";
                break;
            case "exp":
                token = "*10^";
                break;
            case "expf":
                token = "exp(";
                break;
            case "tenx":
                token = "10^";
                break;
            case "abs":
                token = "abs(";
                break;
            case "pi":
                token = "pi";
                break;
            case "tau":
                token = "tau";
                break;
            case "phi":
                token = "phi";
                break;
            case "e":
                token = "e";
                break;
            case "ans":
                token = "ans";
                break;
            case "negate":
                if (!state.expr) {
                    state.expr = "0";
                }
                if (state.expr.startsWith("-")) state.expr = state.expr.slice(1);
                else state.expr = `-${state.expr}`;
                paintCalculator();
                return;
            default:
                token = action;
        }

        if (token !== null) {
            state.expr += token;
        }

        if (usedSecond) {
            state.second = false;
            updateSecondLabels();
        }

        paintCalculator();
    }

    function flashCalculatorKey(action) {
        const buttons = $$("[data-calc]").filter((button) => button.dataset.calc === action);
        buttons.forEach((button) => {
            button.classList.add("is-pressed");
            window.setTimeout(() => button.classList.remove("is-pressed"), 130);
        });
    }

    function useHistoryEntry(index) {
        const entry = historyEntries[index];
        if (!entry) return;
        calcState.expr = entry.expr;
        calcState.lastEquation = "";
        calcState.justEvaluated = false;
        paintCalculator();
    }

    function initCalculator() {
        loadHistory();

        $(".calc-main")?.addEventListener("click", (event) => {
            const button = event.target.closest("[data-calc]");
            if (!button) return;
            pressCalculator(button.dataset.calc);
            flashCalculatorKey(button.dataset.calc);
        });

        $("#historyClear")?.addEventListener("click", () => {
            historyEntries = [];
            saveHistory();
            renderHistory();
        });

        $("#historyList")?.addEventListener("click", (event) => {
            const item = event.target.closest(".history-item");
            if (item) useHistoryEntry(Number(item.dataset.index));
        });

        $("#historyList")?.addEventListener("keydown", (event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            const item = event.target.closest(".history-item");
            if (!item) return;
            event.preventDefault();
            useHistoryEntry(Number(item.dataset.index));
        });

        $("#historyToggle")?.addEventListener("click", () => {
            const history = $("#calcHistory");
            const toggle = $("#historyToggle");
            if (!history || !toggle) return;
            const open = history.classList.toggle("is-open");
            toggle.setAttribute("aria-expanded", String(open));
        });

        updateAngleUI();
        updateSecondLabels();
        setMemoryFlag();
        paintCalculator();

        document.addEventListener("keydown", handleCalculatorKeydown);
    }

    function handleCalculatorKeydown(event) {
        if (document.body.classList.contains("is-booting")) return;
        if (document.body.classList.contains("is-leaving")) return;
        if (activeTab !== "calc") return;
        if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;

        const target = event.target;
        if (target instanceof Element && target.closest("input, textarea, select, button, a, [contenteditable]")) return;

        const key = event.key;
        let action = null;

        if (/^[0-9.]$/.test(key)) action = key;
        else if (["+", "-", "*", "/", "^", "(", ")", "%", "!"].includes(key)) action = key;
        else if (key === "Enter" || key === "=") action = "=";
        else if (key === "Escape") action = "ac";
        else if (key === "Backspace" || key === "Delete") action = "del";

        if (!action) return;
        event.preventDefault();
        pressCalculator(action);
        if (action !== "ac" && action !== "del" && action !== "=") flashCalculatorKey(action);
    }

    /* ── Alat matematika ──────────────────────────────────── */

    const MATH_TOOLS = [
        {
            id: "quadratic",
            label: "Kuadrat",
            kicker: "ALJABAR / POLINOMIAL",
            title: "Persamaan kuadrat.",
            desc: "Cari akar real atau kompleks, diskriminan, dan titik puncak dari ax² + bx + c = 0.",
            formula: "x = (−b ± √(b² − 4ac)) / 2a",
            fields: [
                { key: "a", label: "Koefisien a", type: "number", value: 1, step: "any" },
                { key: "b", label: "Koefisien b", type: "number", value: -3, step: "any" },
                { key: "c", label: "Konstanta c", type: "number", value: 2, step: "any" }
            ],
            compute(values) {
                const a = requireNumber(values.a, "Koefisien a");
                const b = requireNumber(values.b, "Koefisien b");
                const c = requireNumber(values.c, "Konstanta c");

                if (a === 0) {
                    if (b === 0) throw new Error("Bukan persamaan kuadrat: a dan b bernilai nol.");
                    const root = -c / b;
                    return {
                        value: `x = ${fmt(root, 10)}`,
                        raw: root,
                        unit: "akar linear",
                        caption: "Karena a = 0, persamaan turun menjadi linear.",
                        details: [
                            ["Akar", fmt(root, 10)],
                            ["Bentuk", `x = −c / b = ${fmt(root, 10)}`]
                        ],
                        formula: "x = −c / b"
                    };
                }

                const discriminant = b * b - 4 * a * c;
                const vertexX = -b / (2 * a);
                const vertexY = a * vertexX * vertexX + b * vertexX + c;
                let value;
                let unit;
                let roots;
                let caption;

                if (discriminant >= 0) {
                    const squareRoot = Math.sqrt(discriminant);
                    const x1 = (-b + squareRoot) / (2 * a);
                    const x2 = (-b - squareRoot) / (2 * a);
                    roots = [x1, x2];
                    value = x1 === x2 ? `x₁ = x₂ = ${fmt(x1, 10)}` : `x₁ = ${fmt(x1, 10)} · x₂ = ${fmt(x2, 10)}`;
                    unit = "akar real";
                    caption = discriminant === 0
                        ? "Diskriminan nol: kedua akar berimpit."
                        : "Diskriminan positif: dua akar real berbeda.";
                } else {
                    const real = -b / (2 * a);
                    const imaginary = Math.sqrt(-discriminant) / (2 * Math.abs(a));
                    roots = [`${fmt(real, 8)} + ${fmt(imaginary, 8)}i`, `${fmt(real, 8)} − ${fmt(imaginary, 8)}i`];
                    value = `x = ${fmt(real, 8)} ± ${fmt(imaginary, 8)}i`;
                    unit = "akar kompleks";
                    caption = "Diskriminan negatif: akar berupa pasangan konjugat kompleks.";
                }

                return {
                    value,
                    unit,
                    caption,
                    details: [
                        ["Diskriminan", fmt(discriminant, 10)],
                        ["Akar 1", roots[0]],
                        ["Akar 2", roots[1]],
                        ["Titik puncak", `(${fmt(vertexX, 8)}, ${fmt(vertexY, 8)})`],
                        ["Jumlah akar", fmt(-b / a, 8)],
                        ["Hasil kali akar", fmt(c / a, 8)]
                    ],
                    formula: "D = b² − 4ac · x = (−b ± √D) / 2a"
                };
            }
        },
        {
            id: "linear",
            label: "Linear 2×2",
            kicker: "SISTEM PERSAMAAN",
            title: "Dua garis, satu titik.",
            desc: "Selesaikan sistem a₁x + b₁y = c₁ dan a₂x + b₂y = c₂ dengan aturan Cramer.",
            formula: "x = (c₁b₂ − b₁c₂) / D · y = (a₁c₂ − c₁a₂) / D",
            fields: [
                { key: "a1", label: "a₁", type: "number", value: 2, step: "any" },
                { key: "b1", label: "b₁", type: "number", value: 1, step: "any" },
                { key: "c1", label: "c₁", type: "number", value: 5, step: "any" },
                { key: "a2", label: "a₂", type: "number", value: 1, step: "any" },
                { key: "b2", label: "b₂", type: "number", value: -1, step: "any" },
                { key: "c2", label: "c₂", type: "number", value: 1, step: "any" }
            ],
            compute(values) {
                const a1 = requireNumber(values.a1, "a₁");
                const b1 = requireNumber(values.b1, "b₁");
                const c1 = requireNumber(values.c1, "c₁");
                const a2 = requireNumber(values.a2, "a₂");
                const b2 = requireNumber(values.b2, "b₂");
                const c2 = requireNumber(values.c2, "c₂");

                const determinant = a1 * b2 - a2 * b1;
                if (Math.abs(determinant) < 1e-12) {
                    throw new Error("Determinan nol: tidak ada solusi unik (garis sejajar atau berimpit).");
                }

                const x = (c1 * b2 - b1 * c2) / determinant;
                const y = (a1 * c2 - c1 * a2) / determinant;

                return {
                    value: `x = ${fmt(x, 10)} · y = ${fmt(y, 10)}`,
                    raw: x,
                    unit: "solusi unik",
                    caption: "Kedua garis berpotongan di satu titik.",
                    details: [
                        ["Determinan D", fmt(determinant, 10)],
                        ["Nilai x", fmt(x, 10)],
                        ["Nilai y", fmt(y, 10)],
                        ["Substitusi 1", fmt(a1 * x + b1 * y, 10)],
                        ["Substitusi 2", fmt(a2 * x + b2 * y, 10)]
                    ],
                    formula: "D = a₁b₂ − a₂b₁"
                };
            }
        },
        {
            id: "stats",
            label: "Statistik",
            kicker: "ANALISIS DATA",
            title: "Bacaan di balik angka.",
            desc: "Tempel deret data untuk memperoleh rata-rata, median, simpangan baku, varians, dan kuartil.",
            formula: "x̄ = Σx / n · s² = Σ(x − x̄)² / (n − 1)",
            fields: [
                {
                    key: "data",
                    label: "Deret data",
                    type: "textarea",
                    full: true,
                    value: "2, 4, 4, 4, 5, 5, 7, 9"
                }
            ],
            compute(values) {
                const numbers = String(values.data)
                    .split(/[\s,;]+/)
                    .filter(Boolean)
                    .map(Number)
                    .filter((number) => Number.isFinite(number));

                if (!numbers.length) throw new Error("Masukkan setidaknya satu angka.");
                const sorted = [...numbers].sort((left, right) => left - right);
                const count = sorted.length;
                const sum = sorted.reduce((total, number) => total + number, 0);
                const mean = sum / count;
                const median = count % 2
                    ? sorted[(count - 1) / 2]
                    : (sorted[count / 2 - 1] + sorted[count / 2]) / 2;

                const variance = count > 1
                    ? sorted.reduce((total, number) => total + (number - mean) ** 2, 0) / (count - 1)
                    : 0;
                const deviation = Math.sqrt(variance);

                const quantile = (q) => {
                    if (count === 1) return sorted[0];
                    const position = (count - 1) * q;
                    const base = Math.floor(position);
                    const rest = position - base;
                    if (base + 1 >= count) return sorted[base];
                    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
                };

                return {
                    value: fmt(mean, 10),
                    raw: mean,
                    unit: "rata-rata",
                    caption: `${count} datum · rentang ${fmt(sorted[0], 6)} sampai ${fmt(sorted[count - 1], 6)}.`,
                    details: [
                        ["Jumlah data", String(count)],
                        ["Total", fmt(sum, 10)],
                        ["Median", fmt(median, 10)],
                        ["Simpangan baku", fmt(deviation, 8)],
                        ["Varians", fmt(variance, 8)],
                        ["Minimum", fmt(sorted[0], 8)],
                        ["Maksimum", fmt(sorted[count - 1], 8)],
                        ["Kuartil 1", fmt(quantile(0.25), 8)],
                        ["Kuartil 3", fmt(quantile(0.75), 8)]
                    ],
                    formula: "Simpangan baku memakai sampel (n − 1)."
                };
            }
        },
        {
            id: "percent",
            label: "Persen",
            kicker: "RASIO & PERUBAHAN",
            title: "Proporsi yang berbicara.",
            desc: "Hitung bagian dari nilai, rasio dalam persen, atau perubahan dari nilai awal ke nilai akhir.",
            formula: "bagian = X% × Y · perubahan = (akhir − awal) / |awal| × 100%",
            fields: [
                {
                    key: "mode",
                    label: "Jenis hitungan",
                    type: "select",
                    value: "of",
                    full: true,
                    options: [
                        { value: "of", label: "X% dari Y" },
                        { value: "ratio", label: "X adalah berapa persen dari Y" },
                        { value: "change", label: "Perubahan dari X ke Y" }
                    ]
                },
                { key: "x", label: "Angka X", type: "number", value: 15, step: "any" },
                { key: "y", label: "Angka Y", type: "number", value: 200, step: "any" }
            ],
            compute(values) {
                const mode = values.mode;
                const x = requireNumber(values.x, "Angka X");
                const y = requireNumber(values.y, "Angka Y");

                if (mode === "of") {
                    const result = x / 100 * y;
                    return {
                        value: fmt(result, 10),
                        raw: result,
                        unit: "nilai",
                        caption: `${fmt(x, 8)}% dari ${fmt(y, 8)}.`,
                        details: [
                            ["Persen", `${fmt(x, 8)}%`],
                            ["Nilai acuan", fmt(y, 8)],
                            ["Hasil", fmt(result, 10)],
                            ["Rumus", "X / 100 × Y"]
                        ],
                        formula: "bagian = X / 100 × Y"
                    };
                }

                if (mode === "ratio") {
                    if (y === 0) throw new Error("Pembagi Y tidak boleh nol.");
                    const result = x / y * 100;
                    return {
                        value: fmt(result, 10),
                        raw: result,
                        unit: "%",
                        caption: `${fmt(x, 8)} adalah ${fmt(result, 8)}% dari ${fmt(y, 8)}.`,
                        details: [
                            ["Nilai X", fmt(x, 8)],
                            ["Nilai Y", fmt(y, 8)],
                            ["Persentase", `${fmt(result, 10)}%`],
                            ["Rumus", "X / Y × 100"]
                        ],
                        formula: "persentase = X / Y × 100%"
                    };
                }

                if (x === 0) throw new Error("Nilai awal X tidak boleh nol.");
                const change = (y - x) / Math.abs(x) * 100;
                return {
                    value: `${change >= 0 ? "+" : ""}${fmt(change, 10)}`,
                    raw: change,
                    unit: "% perubahan",
                    caption: change >= 0
                        ? `Naik ${fmt(Math.abs(change), 8)}% dari ${fmt(x, 8)} ke ${fmt(y, 8)}.`
                        : `Turun ${fmt(Math.abs(change), 8)}% dari ${fmt(x, 8)} ke ${fmt(y, 8)}.`,
                    details: [
                        ["Nilai awal", fmt(x, 8)],
                        ["Nilai akhir", fmt(y, 8)],
                        ["Selisih", fmt(y - x, 8)],
                        ["Perubahan", `${change >= 0 ? "+" : ""}${fmt(change, 10)}%`]
                    ],
                    formula: "perubahan = (akhir − awal) / |awal| × 100%"
                };
            }
        },
        {
            id: "gcdlcm",
            label: "FPB & KPK",
            kicker: "TEORI BILANGAN",
            title: "Faktor yang menyatukan.",
            desc: "Cari faktor persekutuan terbesar, kelipatan persekutuan terkecil, dan faktorisasi prima.",
            formula: "FPB(a, b) × KPK(a, b) = a × b",
            fields: [
                { key: "a", label: "Bilangan a", type: "number", value: 48, step: 1 },
                { key: "b", label: "Bilangan b", type: "number", value: 18, step: 1 }
            ],
            compute(values) {
                let a = requireNumber(values.a, "Bilangan a");
                let b = requireNumber(values.b, "Bilangan b");
                if (!Number.isInteger(a) || !Number.isInteger(b)) throw new Error("Masukkan bilangan bulat.");
                a = Math.abs(a);
                b = Math.abs(b);
                if (a === 0 && b === 0) throw new Error("FPB dari 0 dan 0 tidak terdefinisi.");

                const gcd = (left, right) => {
                    let x = left;
                    let y = right;
                    while (y) [x, y] = [y, x % y];
                    return x;
                };

                const factorize = (number) => {
                    if (number === 0) return "0";
                    if (number === 1) return "1";
                    let remaining = number;
                    const factors = [];
                    for (let divisor = 2; divisor * divisor <= remaining; divisor += 1) {
                        let exponent = 0;
                        while (remaining % divisor === 0) {
                            remaining /= divisor;
                            exponent += 1;
                        }
                        if (exponent) factors.push(exponent === 1 ? String(divisor) : `${divisor}^${exponent}`);
                    }
                    if (remaining > 1) factors.push(String(remaining));
                    return factors.join(" × ");
                };

                const greatest = gcd(a, b);
                const least = greatest === 0 ? 0 : (a / greatest) * b;
                const divisorCount = (number) => {
                    if (number === 0) return "∞";
                    let remaining = number;
                    let total = 1;
                    for (let divisor = 2; divisor * divisor <= remaining; divisor += 1) {
                        let exponent = 0;
                        while (remaining % divisor === 0) {
                            remaining /= divisor;
                            exponent += 1;
                        }
                        if (exponent) total *= exponent + 1;
                    }
                    if (remaining > 1) total *= 2;
                    return String(total);
                };

                return {
                    value: String(greatest),
                    raw: greatest,
                    unit: "FPB",
                    caption: `FPB ${a} dan ${b} adalah ${greatest}; KPK-nya ${least}.`,
                    details: [
                        ["FPB", String(greatest)],
                        ["KPK", String(least)],
                        ["Faktorisasi a", factorize(a)],
                        ["Faktorisasi b", factorize(b)],
                        ["Jumlah pembagi a", divisorCount(a)],
                        ["Jumlah pembagi b", divisorCount(b)]
                    ],
                    formula: "FPB × KPK = a × b"
                };
            }
        },
        {
            id: "triangle",
            label: "Segitiga",
            kicker: "GEOMETRI",
            title: "Tiga sisi, seluruh cerita.",
            desc: "Hitung luas, keliling, sudut, jari-jari lingkaran luar dan dalam dari panjang tiga sisi.",
            formula: "L = √(s(s−a)(s−b)(s−c)) · s = (a+b+c)/2",
            fields: [
                { key: "a", label: "Sisi a", type: "number", value: 3, step: "any" },
                { key: "b", label: "Sisi b", type: "number", value: 4, step: "any" },
                { key: "c", label: "Sisi c", type: "number", value: 5, step: "any" }
            ],
            compute(values) {
                const a = requirePositive(values.a, "Sisi a");
                const b = requirePositive(values.b, "Sisi b");
                const c = requirePositive(values.c, "Sisi c");

                if (a + b <= c || a + c <= b || b + c <= a) {
                    throw new Error("Ketiga sisi tidak membentuk segitiga (melanggar pertidaksamaan segitiga).");
                }

                const semi = (a + b + c) / 2;
                const area = Math.sqrt(semi * (semi - a) * (semi - b) * (semi - c));
                const angleA = Math.acos((b * b + c * c - a * a) / (2 * b * c)) * 180 / Math.PI;
                const angleB = Math.acos((a * a + c * c - b * b) / (2 * a * c)) * 180 / Math.PI;
                const angleC = 180 - angleA - angleB;
                const circumradius = a * b * c / (4 * area);
                const inradius = area / semi;

                const sorted = [a, b, c].sort((left, right) => left - right);
                const [short, middle, long] = sorted;
                const epsilon = 1e-7;
                let type;
                if (Math.abs(short - long) < epsilon) type = "Sama sisi";
                else if (Math.abs(short - middle) < epsilon || Math.abs(middle - long) < epsilon) type = "Sama kaki";
                else type = "Sembarang";

                const right = Math.abs(long * long - (short * short + middle * middle)) < epsilon;
                if (right) type += " · siku-siku";
                else if (long * long > short * short + middle * middle) type += " · tumpul";
                else type += " · lancip";

                return {
                    value: fmt(area, 10),
                    raw: area,
                    unit: "satuan luas",
                    caption: `Segitiga ${type.toLowerCase()} dengan keliling ${fmt(a + b + c, 8)}.`,
                    details: [
                        ["Keliling", fmt(a + b + c, 10)],
                        ["Sudut A", `${fmt(angleA, 6)}°`],
                        ["Sudut B", `${fmt(angleB, 6)}°`],
                        ["Sudut C", `${fmt(angleC, 6)}°`],
                        ["Jari-jari luar", fmt(circumradius, 8)],
                        ["Jari-jari dalam", fmt(inradius, 8)],
                        ["Jenis", type]
                    ],
                    formula: "L = √(s(s−a)(s−b)(s−c))"
                };
            }
        }
    ];

    /* ── Alat astro & fisika ──────────────────────────────── */

    const ASTRO_TOOLS = [
        {
            id: "gravity",
            label: "Gravitasi",
            kicker: "MEKANIKA LANGIT",
            title: "Gaya yang tidak terlihat.",
            desc: "Hitung gaya tarik Newton antara dua massa, beserta percepatan yang dialami masing-masing.",
            formula: "F = G · m₁ · m₂ / r²",
            fields: [
                { key: "m1", label: "Massa 1 (kg)", type: "number", value: 5.97237e24, step: "any" },
                { key: "m2", label: "Massa 2 (kg)", type: "number", value: 7.342e22, step: "any" },
                { key: "r", label: "Jarak pusat (m)", type: "number", value: 384400000, step: "any" }
            ],
            compute(values) {
                const m1 = requirePositive(values.m1, "Massa 1");
                const m2 = requirePositive(values.m2, "Massa 2");
                const distance = requirePositive(values.r, "Jarak");
                const force = G * m1 * m2 / (distance * distance);
                const acceleration1 = force / m1;
                const acceleration2 = force / m2;

                return {
                    value: fmt(force, 8),
                    raw: force,
                    unit: "newton",
                    caption: "Gaya tarik-menarik simetris; percepatan bergantung pada massa masing-masing.",
                    details: [
                        ["Gaya (F)", `${fmt(force, 8)} N`],
                        ["Percepatan m₁", `${fmt(acceleration1, 6)} m/s²`],
                        ["Percepatan m₂", `${fmt(acceleration2, 6)} m/s²`],
                        ["Jarak", `${fmt(distance, 6)} m`],
                        ["Rasio percepatan", fmt(acceleration1 / acceleration2, 6)]
                    ],
                    formula: "F = G m₁ m₂ / r² · a = F / m"
                };
            }
        },
        {
            id: "blackhole",
            label: "Lubang hitam",
            kicker: "RELATIVITAS UMUM",
            title: "Batas yang tak kembali.",
            desc: "Radius Schwarzschild, foton sfer, ISCO, kepadatan horizon, dan suhu Hawking sebuah massa.",
            formula: "rₛ = 2GM / c²",
            fields: [
                { key: "mass", label: "Massa", type: "number", value: 10, step: "any" },
                {
                    key: "massUnit",
                    label: "Satuan massa",
                    type: "select",
                    value: "sun",
                    options: [
                        { value: "sun", label: "Massa Matahari (M☉)" },
                        { value: "kg", label: "Kilogram (kg)" }
                    ]
                }
            ],
            compute(values) {
                const mass = requirePositive(values.mass, "Massa");
                const kilograms = values.massUnit === "sun" ? mass * SOLAR_MASS : mass;
                const radius = 2 * G * kilograms / (C * C);
                const photonSphere = 1.5 * radius;
                const isco = 3 * radius;
                const density = kilograms / (4 / 3 * Math.PI * radius ** 3);
                const hawking = PLANCK * C ** 3 / (8 * Math.PI * G * kilograms * BOLTZMANN);

                return {
                    value: fmt(radius / 1000, 8),
                    raw: radius,
                    unit: "km · radius Schwarzschild",
                    caption: `Horizon peristiwa untuk ${fmt(mass, 6)} ${values.massUnit === "sun" ? "M☉" : "kg"}.`,
                    details: [
                        ["Massa", `${fmt(kilograms, 8)} kg`],
                        ["Radius Schwarzschild", `${fmt(radius / 1000, 8)} km`],
                        ["Foton sfer", `${fmt(photonSphere / 1000, 8)} km`],
                        ["ISCO", `${fmt(isco / 1000, 8)} km`],
                        ["Kepadatan horizon", `${fmt(density, 6)} kg/m³`],
                        ["Suhu Hawking", `${fmt(hawking, 6)} K`]
                    ],
                    formula: "rₛ = 2GM/c² · r_ph = 1.5rₛ · r_ISCO = 3rₛ"
                };
            }
        },
        {
            id: "escape",
            label: "Kecepatan lepas",
            kicker: "ENERGI ORBIT",
            title: "Cara melepaskan diri.",
            desc: "Kecepatan lepas dan kecepatan orbit rendah untuk massa serta radius benda langit.",
            formula: "v_esc = √(2GM / r)",
            fields: [
                { key: "mass", label: "Massa benda (kg)", type: "number", value: 5.97237e24, step: "any" },
                { key: "radius", label: "Radius benda (km)", type: "number", value: 6371, step: "any" }
            ],
            compute(values) {
                const mass = requirePositive(values.mass, "Massa");
                const radius = requirePositive(values.radius, "Radius") * 1000;
                const escape = Math.sqrt(2 * G * mass / radius);
                const orbital = Math.sqrt(G * mass / radius);
                const period = 2 * Math.PI * Math.sqrt(radius ** 3 / (G * mass));

                return {
                    value: fmt(escape / 1000, 8),
                    raw: escape,
                    unit: "km/s · kecepatan lepas",
                    caption: "Kecepatan lepas diukur dari permukaan; orbit rendah membutuhkan √2 lebih kecil.",
                    details: [
                        ["Kecepatan lepas", `${fmt(escape / 1000, 8)} km/s`],
                        ["Kecepatan orbit rendah", `${fmt(orbital / 1000, 8)} km/s`],
                        ["Periode orbit permukaan", `${fmt(period / 60, 7)} menit`],
                        ["Escape dalam m/s", fmt(escape, 8)],
                        ["Fraksi kecepatan cahaya", `${fmt(escape / C * 100, 6)}%`]
                    ],
                    formula: "v_esc = √(2GM/r) · v_orb = √(GM/r)"
                };
            }
        },
        {
            id: "orbit",
            label: "Orbit",
            kicker: "ASTRODINAMIKA",
            title: "Lingkaran di sekitar massa.",
            desc: "Kecepatan, periode, dan keliling orbit lingkaran pada ketinggian tertentu.",
            formula: "v = √(GM / (R + h)) · T = 2π√((R + h)³ / GM)",
            fields: [
                { key: "mass", label: "Massa pusat (kg)", type: "number", value: 5.97237e24, step: "any" },
                { key: "radius", label: "Radius pusat (km)", type: "number", value: 6371, step: "any" },
                { key: "altitude", label: "Ketinggian orbit (km)", type: "number", value: 400, step: "any" }
            ],
            compute(values) {
                const mass = requirePositive(values.mass, "Massa pusat");
                const radius = requirePositive(values.radius, "Radius pusat");
                const altitude = requireNumber(values.altitude, "Ketinggian orbit");
                if (altitude < 0) throw new Error("Ketinggian orbit tidak boleh negatif.");

                const orbitRadius = (radius + altitude) * 1000;
                const velocity = Math.sqrt(G * mass / orbitRadius);
                const period = 2 * Math.PI * Math.sqrt(orbitRadius ** 3 / (G * mass));
                const circumference = 2 * Math.PI * orbitRadius;
                const angularVelocity = velocity / orbitRadius;

                return {
                    value: fmt(velocity / 1000, 8),
                    raw: velocity,
                    unit: "km/s · kecepatan orbit",
                    caption: `Orbit lingkaran pada ketinggian ${fmt(altitude, 6)} km di atas radius ${fmt(radius, 6)} km.`,
                    details: [
                        ["Kecepatan orbit", `${fmt(velocity / 1000, 8)} km/s`],
                        ["Periode", `${fmt(period / 60, 8)} menit`],
                        ["Periode", `${fmt(period / 3600, 6)} jam`],
                        ["Keliling orbit", `${fmt(circumference / 1000, 8)} km`],
                        ["Kecepatan sudut", `${fmt(angularVelocity, 6)} rad/s`],
                        ["Ketinggian", `${fmt(altitude, 6)} km`]
                    ],
                    formula: "v = √(GM/r) · T = 2π√(r³/GM)"
                };
            }
        },
        {
            id: "planetweight",
            label: "Berat planet",
            kicker: "GRAVITASI PERMUKAAN",
            title: "Massa sama, berat berbeda.",
            desc: "Analisis berat satu massa di seluruh dunia tata surya, Bulan, Matahari, dan Pluto.",
            formula: "W = m · g · g = GM / R²",
            fields: [
                { key: "mass", label: "Massa benda (kg)", type: "number", value: 70, step: "any" },
                {
                    key: "body",
                    label: "Dunia acuan",
                    type: "select",
                    value: "earth",
                    full: true,
                    options: PLANETS.map((planet) => ({
                        value: planet.id,
                        label: `${planet.name} · ${planet.label}`
                    }))
                }
            ],
            compute(values) {
                const mass = requirePositive(values.mass, "Massa benda");
                const body = PLANET_BY_ID[values.body] || PLANET_BY_ID.earth;
                const weight = mass * body.gravity;
                const earthWeight = mass * PLANET_BY_ID.earth.gravity;
                const sunWeight = mass * PLANET_BY_ID.sun.gravity;
                const barsBodies = PLANETS.filter((planet) => planet.id !== "sun");
                const maxWeight = Math.max(...barsBodies.map((planet) => mass * planet.gravity));

                return {
                    value: fmt(weight, 8),
                    raw: weight,
                    unit: `newton · ${body.name}`,
                    caption: `Berat ${fmt(mass, 7)} kg di ${body.name}; gravitasi permukaan ${fmt(body.gravity, 5)} m/s².`,
                    details: [
                        ["Massa", `${fmt(mass, 8)} kg`],
                        ["Gravitasi", `${fmt(body.gravity, 5)} m/s²`],
                        ["Berat", `${fmt(weight, 8)} N`],
                        ["Setara kilogram-gaya", `${fmt(weight / 9.80665, 7)} kgf`],
                        ["Berat di Bumi", `${fmt(earthWeight, 8)} N`],
                        ["Rasio terhadap Bumi", fmt(weight / earthWeight, 5)],
                        ["Berat di Matahari", `${fmt(sunWeight, 8)} N`]
                    ],
                    bars: barsBodies.map((planet) => ({
                        name: planet.name,
                        value: `${fmt(mass * planet.gravity, 6)} N`,
                        ratio: clamp((mass * planet.gravity) / maxWeight, 0.03, 1),
                        current: planet.id === body.id
                    })),
                    formula: "W = m g · g = GM/R²"
                };
            }
        },
        {
            id: "massweight",
            label: "Massa & berat",
            kicker: "MEKANIKA DASAR",
            title: "Massa tetap, berat setempat.",
            desc: "Ubah massa menjadi berat pada gravitasi tertentu, lengkap dengan perbandingan Bulan, Mars, dan Jupiter.",
            formula: "W = m · g · 1 kgf = 9.80665 N",
            fields: [
                { key: "mass", label: "Massa (kg)", type: "number", value: 70, step: "any" },
                { key: "gravity", label: "Gravitasi (m/s²)", type: "number", value: 9.80665, step: "any" }
            ],
            compute(values) {
                const mass = requirePositive(values.mass, "Massa");
                const gravity = requirePositive(values.gravity, "Gravitasi");
                const weight = mass * gravity;
                const kgf = weight / 9.80665;
                const poundForce = weight / 4.4482216152605;

                return {
                    value: fmt(weight, 8),
                    raw: weight,
                    unit: "newton",
                    caption: `Massa ${fmt(mass, 7)} kg pada gravitasi ${fmt(gravity, 5)} m/s².`,
                    details: [
                        ["Berat", `${fmt(weight, 8)} N`],
                        ["Kilogram-gaya", `${fmt(kgf, 8)} kgf`],
                        ["Pon-gaya", `${fmt(poundForce, 7)} lbf`],
                        ["Berat di Bulan", `${fmt(mass * PLANET_BY_ID.moon.gravity, 7)} N`],
                        ["Berat di Mars", `${fmt(mass * PLANET_BY_ID.mars.gravity, 7)} N`],
                        ["Berat di Jupiter", `${fmt(mass * PLANET_BY_ID.jupiter.gravity, 7)} N`],
                        ["Berat di Bumi", `${fmt(mass * PLANET_BY_ID.earth.gravity, 7)} N`]
                    ],
                    formula: "W = m g · lbf = W / 4.4482216152605"
                };
            }
        },
        {
            id: "emc2",
            label: "E = mc²",
            kicker: "ENERGI REST",
            title: "Massa yang menjadi energi.",
            desc: "Energi ekuivalen massa, dari joule hingga setara TNT dan konsumsi energi dunia.",
            formula: "E = m c²",
            fields: [
                { key: "mass", label: "Massa", type: "number", value: 1, step: "any" },
                {
                    key: "massUnit",
                    label: "Satuan massa",
                    type: "select",
                    value: "kg",
                    options: [
                        { value: "kg", label: "Kilogram (kg)" },
                        { value: "sun", label: "Massa Matahari (M☉)" }
                    ]
                }
            ],
            compute(values) {
                const mass = requirePositive(values.mass, "Massa");
                const kilograms = values.massUnit === "sun" ? mass * SOLAR_MASS : mass;
                const energy = kilograms * C * C;
                const tntMegatons = energy / (TNT * 1e6);
                const worldYears = energy / 6.3e20;

                return {
                    value: fmt(energy, 8),
                    raw: energy,
                    unit: "joule",
                    caption: `Energi rest untuk ${fmt(mass, 7)} ${values.massUnit === "sun" ? "M☉" : "kg"}.`,
                    details: [
                        ["Energi", `${fmt(energy, 8)} J`],
                        ["Terajoule", `${fmt(energy / 1e12, 8)} TJ`],
                        ["Kilowatt-jam", `${fmt(energy / 3.6e6, 8)} kWh`],
                        ["Setara TNT", `${fmt(tntMegatons, 7)} megaton`],
                        ["Konsumsi dunia", `${fmt(worldYears, 7)} tahun`],
                        ["Massa", `${fmt(kilograms, 8)} kg`]
                    ],
                    formula: "E = m c² · c = 299 792 458 m/s"
                };
            }
        },
        {
            id: "hubble",
            label: "Hubble",
            kicker: "KOSMOLOGI",
            title: "Membaca pengembangan alam.",
            desc: "Jarak kosmologis dari kecepatan resesi, waktu Hubble, dan redshift sederhana.",
            formula: "v = H₀ · d · t_H = 1 / H₀",
            fields: [
                { key: "velocity", label: "Kecepatan resesi (km/s)", type: "number", value: 1000, step: "any" },
                { key: "hubble", label: "Konstanta Hubble H₀ (km/s/Mpc)", type: "number", value: 70, step: "any" }
            ],
            compute(values) {
                const velocity = requireNumber(values.velocity, "Kecepatan resesi");
                const hubble = requirePositive(values.hubble, "Konstanta Hubble");
                const distance = velocity / hubble;
                const lightYears = distance * 3.26156e6;
                const kilometers = distance * PARSEC * 1e6 / 1000;
                const hubbleTime = (PARSEC * 1e6 / 1000) / hubble / 3.15576e16;
                const redshift = velocity / (C / 1000);

                return {
                    value: fmt(distance, 8),
                    raw: distance,
                    unit: "megaparsek",
                    caption: "Perkiraan linear Hubble untuk kecepatan rendah; kosmologi presisi membutuhkan model ΛCDM.",
                    details: [
                        ["Jarak", `${fmt(distance, 8)} Mpc`],
                        ["Jarak", `${fmt(lightYears, 8)} tahun cahaya`],
                        ["Jarak", `${fmt(lightYears / 1e6, 7)} juta tahun cahaya`],
                        ["Jarak", `${fmt(kilometers, 7)} km`],
                        ["Waktu Hubble", `${fmt(hubbleTime, 6)} miliar tahun`],
                        ["Redshift z", fmt(redshift, 7)]
                    ],
                    formula: "d = v / H₀ · t_H = 1 / H₀"
                };
            }
        }
    ];

    const TOOL_COUNT = 1 + MATH_TOOLS.length + ASTRO_TOOLS.length + UNIT_CATEGORY_IDS.length;

    /* ── Render alat ──────────────────────────────────────── */

    const toolState = {
        math: MATH_TOOLS[0].id,
        astro: ASTRO_TOOLS[0].id
    };

    function toolModule(which) {
        return which === "math"
            ? { tools: MATH_TOOLS, nav: $("#mathTools"), body: $("#mathToolBody") }
            : { tools: ASTRO_TOOLS, nav: $("#astroTools"), body: $("#astroToolBody") };
    }

    function fieldControlHTML(field) {
        const full = field.full ? " field--full" : "";
        const value = field.value ?? "";
        let control = "";

        if (field.type === "select") {
            control = `<div class="field__control"><select data-field="${escapeHTML(field.key)}">${(field.options || []).map((option) => {
                const optionValue = typeof option === "string" ? option : option.value;
                const optionLabel = typeof option === "string" ? option : option.label;
                const selected = String(optionValue) === String(value) ? " selected" : "";
                return `<option value="${escapeHTML(optionValue)}"${selected}>${escapeHTML(optionLabel)}</option>`;
            }).join("")}</select></div>`;
        } else if (field.type === "textarea") {
            control = `<div class="field__control"><textarea data-field="${escapeHTML(field.key)}" rows="4" spellcheck="false" placeholder="${escapeHTML(field.placeholder || "")}">${escapeHTML(value)}</textarea></div>`;
        } else {
            const type = field.type === "number" ? "number" : "text";
            const step = field.step ? ` step="${escapeHTML(field.step)}"` : "";
            control = `<div class="field__control"><input type="${type}" data-field="${escapeHTML(field.key)}" value="${escapeHTML(value)}"${step}${type === "number" ? ' inputmode="decimal"' : ""} autocomplete="off" placeholder="${escapeHTML(field.placeholder || "")}"></div>`;
        }

        return `<label class="field${full}"><span>${escapeHTML(field.label)}</span>${control}</label>`;
    }

    function toolHeaderHTML(tool) {
        return `
            <header class="tool-head">
                <div>
                    <p class="tool-kicker">${escapeHTML(tool.kicker)}</p>
                    <h3>${escapeHTML(tool.title)}</h3>
                    <p>${escapeHTML(tool.desc)}</p>
                </div>
                <span class="tool-formula">${escapeHTML(tool.formula)}</span>
            </header>
        `;
    }

    function toolFormHTML(tool) {
        return `
            <form class="tool-form" novalidate>
                ${tool.fields.map(fieldControlHTML).join("")}
                <div class="tool-actions">
                    <button class="calc-submit" type="submit">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg>
                        <span>Hitung</span>
                    </button>
                    <span class="tool-hint">Hasil diperbarui otomatis saat nilai berubah.</span>
                </div>
            </form>
            <div class="tool-output" id="toolOutput" aria-live="polite"></div>
        `;
    }

    function renderToolResult(tool, output, payload) {
        const { value, unit, caption, details = [], bars = [], raw } = payload;
        const rawAttribute = raw !== undefined && raw !== null && Number.isFinite(Number(raw))
            ? ` data-raw="${escapeHTML(String(raw))}"`
            : "";

        const detailsHTML = details.length
            ? `<dl class="result-grid">${details.map(([label, display]) => `
                    <div><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(display)}</dd></div>
                `).join("")}</dl>`
            : "";

        const barsHTML = bars.length
            ? `<div class="bar-list">${bars.map((bar) => `
                    <div class="bar-row${bar.current ? " is-current" : ""}" style="--bar:${escapeHTML(bar.ratio)}">
                        <span class="bar-row__name">${escapeHTML(bar.name)}</span>
                        <span class="bar-row__track"><i></i></span>
                        <span class="bar-row__value">${escapeHTML(bar.value)}</span>
                    </div>
                `).join("")}</div>`
            : "";

        output.innerHTML = `
            <p class="output-kicker">HASIL / ${escapeHTML(tool.label.toUpperCase())}</p>
            <div class="output-primary">
                <span class="output-value"${rawAttribute}>${escapeHTML(value)}</span>
                <span class="output-unit">${escapeHTML(unit)}</span>
            </div>
            <p class="output-caption">${escapeHTML(caption)}</p>
            ${detailsHTML}
            ${barsHTML}
            <div class="formula-note">${escapeHTML(tool.formula)}</div>
        `;

        if (bars.length) {
            window.setTimeout(() => {
                $$(".bar-row", output).forEach((row) => row.classList.add("is-visible"));
            }, 60);
        }
    }

    function computeToolOutput(tool, output, body) {
        if (!output) return;
        const values = {};
        tool.fields.forEach((field) => {
            const control = body.querySelector(`[data-field="${field.key}"]`);
            values[field.key] = control ? control.value : field.value;
        });

        try {
            const payload = tool.compute(values);
            renderToolResult(tool, output, payload);
        } catch (error) {
            output.innerHTML = `
                <div class="empty-output">
                    <span>!</span>
                    <p>${escapeHTML(error.message || "Nilai yang dimasukkan belum valid.")}</p>
                </div>
            `;
        }
    }

    function renderToolBody(which, tool) {
        const { body } = toolModule(which);
        if (!body) return;

        body.innerHTML = `${toolHeaderHTML(tool)}<div class="tool-grid">${toolFormHTML(tool)}</div>`;

        const form = $(".tool-form", body);
        const output = $(".tool-output", body);
        if (!form || !output) return;

        let timer = 0;
        const run = () => computeToolOutput(tool, output, body);

        form.addEventListener("submit", (event) => {
            event.preventDefault();
            run();
        });

        form.addEventListener("input", () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(run, 180);
        });

        form.addEventListener("change", run);

        run();
    }

    function selectTool(which, id, options = {}) {
        const { tools, nav, body } = toolModule(which);
        const tool = tools.find((candidate) => candidate.id === id) || tools[0];
        if (!tool || !body) return;

        toolState[which] = tool.id;

        $$(".tool-tab", nav).forEach((button) => {
            const active = button.dataset.tool === tool.id;
            button.classList.toggle("is-active", active);
            button.setAttribute("aria-selected", String(active));
            button.tabIndex = active ? 0 : -1;
        });

        const activeToolTab = $(".tool-tab.is-active", nav);
        if (options.animate !== false && activeToolTab && nav.scrollWidth > nav.clientWidth + 2) {
            activeToolTab.scrollIntoView({
                inline: "center",
                block: "nearest",
                behavior: reducedMotion.matches ? "auto" : "smooth"
            });
        }

        renderToolBody(which, tool);

        if (options.animate !== false && !reducedMotion.matches) {
            const animation = body.animate(
                [
                    { opacity: 0, transform: "translate3d(0, 16px, 0)" },
                    { opacity: 1, transform: "translate3d(0, 0, 0)" }
                ],
                { duration: 620, easing: EASE, fill: "both" }
            );
            animation.addEventListener("finish", () => animation.cancel(), { once: true });
        }
    }

    function initTools() {
        const configs = [
            { which: "math", tools: MATH_TOOLS },
            { which: "astro", tools: ASTRO_TOOLS }
        ];

        configs.forEach(({ which, tools }) => {
            const { nav } = toolModule(which);
            if (!nav) return;

            nav.innerHTML = tools.map((tool) => `
                <button class="tool-tab" type="button" role="tab" aria-selected="false" tabindex="-1" data-tool="${tool.id}">
                    ${escapeHTML(tool.label)}
                </button>
            `).join("");

            nav.addEventListener("click", (event) => {
                const button = event.target.closest(".tool-tab");
                if (!button) return;
                selectTool(which, button.dataset.tool);
            });

            nav.addEventListener("keydown", (event) => {
                const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];
                if (!keys.includes(event.key)) return;
                event.preventDefault();
                const buttons = $$(".tool-tab", nav);
                const current = buttons.indexOf(document.activeElement);
                let next = current;

                if (event.key === "Home") next = 0;
                else if (event.key === "End") next = buttons.length - 1;
                else if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (current + 1) % buttons.length;
                else next = (current - 1 + buttons.length) % buttons.length;

                const target = buttons[next];
                target.focus();
                selectTool(which, target.dataset.tool);
            });

            selectTool(which, toolState[which], { animate: false });
        });
    }

    /* ── Konverter satuan ─────────────────────────────────── */

    function fillUnitSelect(select, units, selectedId) {
        if (!select) return;
        select.innerHTML = units.map((unit) => `
            <option value="${escapeHTML(unit.id)}"${unit.id === selectedId ? " selected" : ""}>${escapeHTML(unit.name)} (${escapeHTML(unit.symbol)})</option>
        `).join("");
    }

    function populateUnitCategory(categoryId, fromId, toId) {
        const category = UNIT_CATEGORIES[categoryId];
        if (!category) return;

        const from = fromId && category.units.some((unit) => unit.id === fromId) ? fromId : category.units[0].id;
        const fallbackTo = category.units[1] ? category.units[1].id : category.units[0].id;
        const to = toId && category.units.some((unit) => unit.id === toId) ? toId : fallbackTo;

        fillUnitSelect($("#unitFrom"), category.units, from);
        fillUnitSelect($("#unitTo"), category.units, to);
        updateUnitConversion();
    }

    function updateUnitConversion() {
        const categoryId = $("#unitCategory")?.value || "length";
        const category = UNIT_CATEGORIES[categoryId];
        if (!category) return;

        const fromId = $("#unitFrom")?.value;
        const toId = $("#unitTo")?.value;
        const from = category.units.find((unit) => unit.id === fromId) || category.units[0];
        const to = category.units.find((unit) => unit.id === toId) || category.units[1] || category.units[0];
        const input = numberFrom($("#unitValue")?.value);
        const valid = Number.isFinite(input);

        const resultValue = $("#unitResult .unit-result__value")
            || $("#unitResult")?.querySelector(".unit-result__value");
        const resultUnit = $("#unitResult .unit-result__unit")
            || $("#unitResult")?.querySelector(".unit-result__unit");

        let converted = NaN;
        if (valid) {
            try {
                converted = convertUnit(categoryId, from.id, to.id, input);
            } catch (error) {
                converted = NaN;
            }
        }

        if (resultValue) {
            resultValue.textContent = valid && Number.isFinite(converted) ? fmt(converted, 10) : "—";
            if (valid && Number.isFinite(converted)) resultValue.dataset.raw = String(converted);
            else delete resultValue.dataset.raw;
        }
        if (resultUnit) {
            resultUnit.textContent = valid && Number.isFinite(converted)
                ? `${to.name.toLowerCase()} (${to.symbol})`
                : "masukkan nilai yang valid";
        }

        const list = $("#unitList");
        if (!list) return;

        const baseValue = valid ? unitToBase(category, from, input) : NaN;
        list.innerHTML = category.units.map((unit) => {
            let value = NaN;
            if (valid) {
                try {
                    value = unitFromBase(category, unit, baseValue);
                } catch (error) {
                    value = NaN;
                }
            }
            const active = unit.id === to.id;
            return `
                <div class="unit-row${active ? " is-target" : ""}">
                    <span class="unit-row__name">${escapeHTML(unit.name)}</span>
                    <span class="unit-row__value">${valid && Number.isFinite(value) ? `${fmt(value, 7)} ${escapeHTML(unit.symbol)}` : "—"}</span>
                </div>
            `;
        }).join("");
    }

    function initUnits() {
        const categorySelect = $("#unitCategory");
        const fromSelect = $("#unitFrom");
        const toSelect = $("#unitTo");
        const valueInput = $("#unitValue");
        if (!categorySelect || !fromSelect || !toSelect || !valueInput) return;

        categorySelect.innerHTML = UNIT_CATEGORY_IDS.map((id) => `
            <option value="${escapeHTML(id)}">${escapeHTML(UNIT_CATEGORIES[id].label)}</option>
        `).join("");

        categorySelect.value = "length";
        populateUnitCategory("length");

        categorySelect.addEventListener("change", () => {
            const category = UNIT_CATEGORIES[categorySelect.value];
            populateUnitCategory(categorySelect.value, category.units[0]?.id, category.units[1]?.id);
        });

        valueInput.addEventListener("input", updateUnitConversion);
        fromSelect.addEventListener("change", updateUnitConversion);
        toSelect.addEventListener("change", updateUnitConversion);

        $("#unitSwap")?.addEventListener("click", () => {
            const from = fromSelect.value;
            fromSelect.value = toSelect.value;
            toSelect.value = from;
            updateUnitConversion();
        });
    }

    /* ── Catatan lokal ────────────────────────────────────── */

    function initNotes() {
        const area = $("#noteArea");
        const status = $("#noteStatus");
        const count = $("#noteCount");
        const clear = $("#noteClear");
        if (!area || !status || !count) return;

        area.value = storage.get("a_n", "") || "";
        let timer = 0;
        let clearTimer = 0;
        let clearArmed = false;

        const paintCount = () => {
            count.textContent = `${area.value.length} karakter`;
        };

        const save = (immediate = false) => {
            window.clearTimeout(timer);
            const commit = () => {
                storage.set("a_n", area.value);
                status.textContent = "Tersimpan lokal";
                status.classList.add("is-saved");
            };
            if (immediate) commit();
            else timer = window.setTimeout(commit, 380);
        };

        const resetClear = () => {
            clearArmed = false;
            window.clearTimeout(clearTimer);
            if (clear) {
                clear.textContent = "Hapus";
                clear.classList.remove("is-armed");
            }
        };

        area.addEventListener("input", () => {
            status.textContent = "Menyimpan…";
            status.classList.remove("is-saved");
            paintCount();
            save();
        });

        area.addEventListener("blur", () => save(true));
        window.addEventListener("pagehide", () => save(true));

        $("#noteCopy")?.addEventListener("click", async (event) => {
            const button = event.currentTarget;
            const original = button.textContent;
            try {
                await navigator.clipboard.writeText(area.value);
            } catch (error) {
                const helper = document.createElement("textarea");
                helper.value = area.value;
                helper.style.position = "fixed";
                helper.style.opacity = "0";
                document.body.appendChild(helper);
                helper.select();
                try { document.execCommand("copy"); } catch (copyError) { /* abaikan */ }
                helper.remove();
            }
            button.textContent = "Tersalin";
            window.setTimeout(() => { button.textContent = original; }, 1500);
        });

        $("#noteDownload")?.addEventListener("click", () => {
            const blob = new Blob([area.value], { type: "text/plain;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "catatan-eac.txt";
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1200);
        });

        clear?.addEventListener("click", () => {
            if (!area.value) {
                resetClear();
                return;
            }
            if (!clearArmed) {
                clearArmed = true;
                clear.textContent = "Yakin?";
                clear.classList.add("is-armed");
                clearTimer = window.setTimeout(resetClear, 3200);
                return;
            }
            area.value = "";
            storage.set("a_n", "");
            paintCount();
            status.textContent = "Catatan dihapus";
            status.classList.remove("is-saved");
            resetClear();
            area.focus();
        });

        paintCount();
        status.textContent = area.value ? "Tersimpan lokal" : "Siap menulis";
    }

    /* ── Tabel tata surya ─────────────────────────────────── */

    function renderPlanetTable() {
        const host = $("#planetTable");
        if (!host) return;

        const rows = PLANETS.map((planet) => `
            <tr data-body="${escapeHTML(planet.id)}" data-reveal-item>
                <td>
                    <span class="planet-name" style="--planet-color:${escapeHTML(planet.color)}">
                        <i aria-hidden="true"></i>
                        ${escapeHTML(planet.name)}
                        <small>${escapeHTML(planet.label)}</small>
                    </span>
                </td>
                <td>${escapeHTML(fmt(planet.mass, 5))}</td>
                <td>${escapeHTML(fmt(planet.radius / 1000, 6))}</td>
                <td>${escapeHTML(fmt(planet.gravity, 5))}</td>
                <td>${escapeHTML(fmt(70 * planet.gravity, 6))}</td>
                <td><button class="planet-action" type="button" data-planet="${escapeHTML(planet.id)}">Analisis</button></td>
            </tr>
        `).join("");

        host.innerHTML = `
            <table class="planet-table">
                <thead>
                    <tr>
                        <th scope="col">Dunia</th>
                        <th scope="col">Massa (kg)</th>
                        <th scope="col">Radius (km)</th>
                        <th scope="col">Gravitasi (m/s²)</th>
                        <th scope="col">Berat 70 kg (N)</th>
                        <th scope="col"><span class="sr-only">Aksi</span></th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        `;

        host.addEventListener("click", (event) => {
            const button = event.target.closest("[data-planet]");
            if (!button) return;
            openPlanetAnalysis(button.dataset.planet);
        });
    }

    function openPlanetAnalysis(planetId) {
        if (!PLANET_BY_ID[planetId]) return;
        activateTab("astro", { scroll: false, updateHash: true });
        selectTool("astro", "planetweight", { animate: true });

        const body = $("#astroToolBody");
        const massField = body?.querySelector('[data-field="mass"]');
        const bodyField = body?.querySelector('[data-field="body"]');
        if (massField) massField.value = "70";
        if (bodyField) bodyField.value = planetId;

        const form = body?.querySelector(".tool-form");
        if (form) {
            form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        }

        const instrument = $("#instrument");
        if (instrument) {
            instrument.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "start" });
        }
    }

    /* ── Navigasi tab ─────────────────────────────────────── */

    const TAB_META = {
        calc: {
            kicker: "MODUL 01 / EKSPRESI",
            title: "Kalkulator Ilmiah",
            desc: "Parser ekspresi dengan fungsi trigonometri, logaritma, memori, dan riwayat sesi.",
            badge: "DEG · 12 DIGIT"
        },
        math: {
            kicker: "MODUL 02 / MATEMATIKA",
            title: "Matematika Terapan",
            desc: "Enam alat untuk aljabar, statistik, proporsi, teori bilangan, dan geometri.",
            badge: `${MATH_TOOLS.length} ALAT`
        },
        astro: {
            kicker: "MODUL 03 / ASTRO & FISIKA",
            title: "Langit yang dapat dihitung",
            desc: "Delapan alat untuk gravitasi, lubang hitam, orbit, berat planet, energi, dan kosmologi.",
            badge: `${ASTRO_TOOLS.length} ALAT`
        },
        unit: {
            kicker: "MODUL 04 / KONVERSI",
            title: "Konversi & Skala",
            desc: "Empat belas kategori satuan, dari panjang sehari-hari hingga megaparsek.",
            badge: `${UNIT_CATEGORY_IDS.length} KATEGORI`
        },
        notes: {
            kicker: "MODUL 05 / CATATAN",
            title: "Lembar riset lokal",
            desc: "Catatan tersimpan di peramban ini, siap disalin atau diunduh sebagai berkas teks.",
            badge: "LOKAL · PRIVAT"
        }
    };

    let activeTab = "calc";

    function activateTab(name, options = {}) {
        const meta = TAB_META[name];
        if (!meta) return;

        activeTab = name;
        const tabs = $$(".tab");
        const panels = $$(".panel");

        tabs.forEach((tab) => {
            const active = tab.dataset.tab === name;
            tab.classList.toggle("is-active", active);
            tab.setAttribute("aria-selected", String(active));
            tab.tabIndex = active ? 0 : -1;
            if (active && window.innerWidth <= 1000) {
                tab.scrollIntoView({
                    inline: "center",
                    block: "nearest",
                    behavior: reducedMotion.matches ? "auto" : "smooth"
                });
            }
        });

        let activePanel = null;
        panels.forEach((panel) => {
            const active = panel.dataset.panel === name;
            panel.hidden = !active;
            panel.classList.toggle("is-active", active);
            if (active) activePanel = panel;
        });

        const kicker = $("#consoleKicker");
        const title = $("#consoleTitle");
        const desc = $("#consoleDesc");
        const badge = $("#consoleBadge");
        if (kicker) kicker.textContent = meta.kicker;
        if (title) title.textContent = meta.title;
        if (desc) desc.textContent = meta.desc;
        if (badge) badge.textContent = name === "calc" ? `${calcState.angle} · 12 DIGIT` : meta.badge;

        const historyToggle = $("#historyToggle");
        if (historyToggle) {
            historyToggle.hidden = name !== "calc";
            if (name !== "calc") {
                historyToggle.setAttribute("aria-expanded", "false");
                $("#calcHistory")?.classList.remove("is-open");
            }
        }

        if (activePanel && !reducedMotion.matches) {
            const animation = activePanel.animate(
                [
                    { opacity: 0, transform: "translate3d(0, 18px, 0) scale(.996)" },
                    { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" }
                ],
                { duration: 620, easing: EASE, fill: "both" }
            );
            animation.addEventListener("finish", () => animation.cancel(), { once: true });
        }

        if (options.updateHash !== false) {
            try {
                history.replaceState(null, "", `#${name}`);
            } catch (error) { /* file:// */ }
        }

        if (options.scroll) {
            $("#instrument")?.scrollIntoView({
                behavior: reducedMotion.matches ? "auto" : "smooth",
                block: "start"
            });
        }
    }

    function initTabs() {
        const tabList = $(".tab-list");
        if (!tabList) return;

        tabList.addEventListener("click", (event) => {
            const tab = event.target.closest(".tab");
            if (tab) activateTab(tab.dataset.tab, { scroll: window.innerWidth <= 1000 });
        });

        tabList.addEventListener("keydown", (event) => {
            const keys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"];
            if (!keys.includes(event.key)) return;
            event.preventDefault();

            const tabs = $$(".tab", tabList);
            const current = tabs.indexOf(document.activeElement);
            let next = current;

            if (event.key === "Home") next = 0;
            else if (event.key === "End") next = tabs.length - 1;
            else if (event.key === "ArrowDown" || event.key === "ArrowRight") next = (current + 1) % tabs.length;
            else next = (current - 1 + tabs.length) % tabs.length;

            const target = tabs[next];
            target.focus();
            activateTab(target.dataset.tab);
        });

        $$("[data-jump]").forEach((button) => {
            button.addEventListener("click", () => activateTab(button.dataset.jump, { scroll: true }));
        });

        const hashTab = location.hash.slice(1);
        activateTab(TAB_META[hashTab] ? hashTab : "calc", { updateHash: false });
    }

    /* ── Motion: assembly, reveal, dan partikel ───────────── */

    let particleField = null;
    let scrollDirection = "down";
    let bootFinished = false;

    function revealAll() {
        $$("[data-reveal], [data-reveal-item]").forEach((element) => {
            element.classList.remove("is-above");
            element.classList.add("is-revealed");
        });
        $$("[data-assemble]").forEach((element) => element.classList.add("is-assembled"));
    }

    function runAssembly() {
        const elements = $$("[data-assemble]");
        if (reducedMotion.matches) {
            elements.forEach((element) => element.classList.add("is-assembled"));
            return;
        }

        const centerX = window.innerWidth / 2;
        const centerY = window.innerHeight / 2;

        elements.forEach((element, index) => {
            const rectangle = element.getBoundingClientRect();
            const deltaX = centerX - (rectangle.left + rectangle.width / 2);
            const deltaY = centerY - (rectangle.top + rectangle.height / 2);

            const animation = element.animate(
                [
                    {
                        transform: `translate3d(${deltaX}px, ${deltaY}px, 0) scale(.16)`,
                        opacity: 0
                    },
                    {
                        transform: "translate3d(0, 0, 0) scale(1)",
                        opacity: 1
                    }
                ],
                {
                    duration: 960,
                    delay: 90 + index * 55,
                    easing: EASE,
                    fill: "both"
                }
            );

            animation.addEventListener("finish", () => {
                element.classList.add("is-assembled");
                animation.cancel();
            }, { once: true });
        });
    }

    function initMotion() {
        const documentElement = document.documentElement;
        documentElement.classList.add("motion-ready");

        const targets = $$("[data-reveal], [data-reveal-item]");

        targets.forEach((element) => {
            if (!element.hasAttribute("data-reveal-item")) return;
            const scope = element.closest("[data-reveal-group]") || element.closest("[data-reveal]") || element.parentElement;
            if (!scope) return;
            const siblings = $$("[data-reveal-item]", scope);
            const index = Math.max(0, siblings.indexOf(element));
            element.style.setProperty("--rv-delay", `${Math.min(index, 9) * 55}ms`);
        });

        if (reducedMotion.matches) {
            revealAll();
            return;
        }

        let lastScroll = window.scrollY || 0;
        let scrollTicking = false;

        window.addEventListener("scroll", () => {
            if (scrollTicking) return;
            scrollTicking = true;
            requestAnimationFrame(() => {
                const current = window.scrollY || 0;
                scrollDirection = current > lastScroll ? "down" : "up";
                documentElement.dataset.scrollDirection = scrollDirection;
                lastScroll = current;
                scrollTicking = false;
            });
        }, { passive: true });

        if (!("IntersectionObserver" in window)) {
            revealAll();
            return;
        }

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                const element = entry.target;
                if (entry.isIntersecting) {
                    if (entry.boundingClientRect.top > 0) element.classList.remove("is-above");
                    element.classList.add("is-revealed");
                } else {
                    element.classList.remove("is-revealed");
                    if (entry.boundingClientRect.bottom <= 1) element.classList.add("is-above");
                    else element.classList.remove("is-above");
                }
            });
        }, {
            threshold: 0.012,
            rootMargin: "0px 0px -4% 0px"
        });

        targets.forEach((element) => observer.observe(element));

        requestAnimationFrame(() => {
            targets.forEach((element) => {
                if (element.classList.contains("is-revealed")) return;
                const rectangle = element.getBoundingClientRect();
                if (rectangle.top < window.innerHeight * 0.96 && rectangle.bottom > 0) {
                    if (rectangle.top > 0) element.classList.remove("is-above");
                    element.classList.add("is-revealed");
                } else if (rectangle.bottom <= 0) {
                    element.classList.add("is-above");
                }
            });
        });

        reducedMotion.addEventListener("change", () => {
            if (reducedMotion.matches) {
                revealAll();
                particleField?.stop();
                particleField?.drawStatic();
            } else if (bootFinished) {
                particleField?.start();
            }
        });
    }

    function initParticles() {
        const canvas = $("#particleCanvas");
        if (!canvas) return null;

        const context = canvas.getContext("2d");
        if (!context) return null;

        let width = 0;
        let height = 0;
        let particles = [];
        let animationFrame = 0;
        let running = false;
        let lastDraw = 0;

        const palette = ["201, 173, 128", "243, 238, 230", "169, 201, 174", "120, 128, 148"];

        const createParticle = () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            radius: 0.6 + Math.random() * 1.5,
            vx: (Math.random() - 0.5) * 0.07,
            vy: (Math.random() - 0.5) * 0.055,
            alpha: 0.22 + Math.random() * 0.5,
            phase: Math.random() * Math.PI * 2,
            color: palette[Math.floor(Math.random() * palette.length)]
        });

        const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.max(1, Math.floor(width * dpr));
            canvas.height = Math.max(1, Math.floor(height * dpr));
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            context.setTransform(dpr, 0, 0, dpr, 0, 0);

            const count = clamp(Math.round(width * height / 30000), 24, 66);
            particles = Array.from({ length: count }, createParticle);
            drawStatic();
        };

        const drawStatic = () => {
            context.clearRect(0, 0, width, height);
            particles.forEach((particle) => {
                context.beginPath();
                context.fillStyle = `rgba(${particle.color}, ${particle.alpha * 0.13})`;
                context.arc(particle.x, particle.y, particle.radius * 3.1, 0, Math.PI * 2);
                context.fill();

                context.beginPath();
                context.fillStyle = `rgba(${particle.color}, ${particle.alpha})`;
                context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
                context.fill();
            });
        };

        const drawFrame = (time) => {
            if (!running) return;
            animationFrame = requestAnimationFrame(drawFrame);
            if (time - lastDraw < 32) return;
            lastDraw = time;

            context.clearRect(0, 0, width, height);

            particles.forEach((particle) => {
                particle.x += particle.vx;
                particle.y += particle.vy;
                particle.phase += 0.0028;

                if (particle.x < -8) particle.x = width + 8;
                if (particle.x > width + 8) particle.x = -8;
                if (particle.y < -8) particle.y = height + 8;
                if (particle.y > height + 8) particle.y = -8;

                const shimmer = 0.68 + Math.sin(particle.phase) * 0.32;

                context.beginPath();
                context.fillStyle = `rgba(${particle.color}, ${particle.alpha * 0.12 * shimmer})`;
                context.arc(particle.x, particle.y, particle.radius * 3.4, 0, Math.PI * 2);
                context.fill();

                context.beginPath();
                context.fillStyle = `rgba(${particle.color}, ${particle.alpha * shimmer})`;
                context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
                context.fill();
            });
        };

        const start = () => {
            if (reducedMotion.matches) {
                drawStatic();
                return;
            }
            if (running) return;
            running = true;
            lastDraw = 0;
            animationFrame = requestAnimationFrame(drawFrame);
        };

        const stop = () => {
            running = false;
            cancelAnimationFrame(animationFrame);
        };

        let resizeTimer = 0;
        window.addEventListener("resize", () => {
            window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(() => {
                resize();
                if (running) drawStatic();
            }, 160);
        });

        document.addEventListener("visibilitychange", () => {
            if (document.hidden) stop();
            else if (bootFinished) start();
        });

        resize();

        return { start, stop, drawStatic, resize };
    }

    /* ── Jam WIB ──────────────────────────────────────────── */

    function initClock() {
        const clock = $("#clock");
        if (!clock) return;

        const formatter = new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Jakarta",
            hour12: false,
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        });

        const render = () => {
            clock.innerHTML = `${formatter.format(new Date())} <small>WIB</small>`;
        };

        render();
        window.setInterval(render, 1000);
    }

    /* ── Boot & transisi rute ─────────────────────────────── */

    function bootSequence() {
        const boot = $("#boot");
        if (!boot) {
            document.body.classList.remove("is-booting");
            runAssembly();
            particleField?.start();
            return;
        }

        let recentRoute = false;
        try {
            const marker = Number(sessionStorage.getItem("eac-route-loading-done"));
            recentRoute = Boolean(marker) && Date.now() - marker < 15000;
            if (recentRoute) sessionStorage.removeItem("eac-route-loading-done");
        } catch (error) { /* storage diblokir */ }

        const fill = $("#bootFill");
        const percent = $("#bootPercent");
        const label = $("#bootLabel");

        const finish = () => {
            if (bootFinished) return;
            bootFinished = true;
            if (fill) fill.style.width = "100%";
            if (percent) percent.textContent = "100";
            boot.classList.add("is-done");
            document.body.classList.remove("is-booting");
            document.dispatchEvent(new CustomEvent("eac:ready"));

            window.setTimeout(() => {
                runAssembly();
                window.setTimeout(() => particleField?.start(), 220);
            }, 110);
        };

        if (reducedMotion.matches) {
            if (fill) fill.style.width = "100%";
            if (percent) percent.textContent = "100";
            finish();
            return;
        }

        const duration = recentRoute ? 520 : 1200;
        const started = performance.now();

        const tick = (now) => {
            if (bootFinished) return;
            const progress = clamp((now - started) / duration, 0, 1);
            const eased = 1 - (1 - progress) ** 3;
            if (fill) fill.style.width = `${(eased * 100).toFixed(1)}%`;
            if (percent) percent.textContent = String(Math.round(eased * 100)).padStart(2, "0");
            if (label) {
                if (eased < 0.38) label.textContent = "MENYUSUN INSTRUMEN";
                else if (eased < 0.78) label.textContent = "KALIBRASI ORBIT";
                else label.textContent = "INSTRUMEN SIAP";
            }
            if (progress >= 1) {
                finish();
                return;
            }
            requestAnimationFrame(tick);
        };

        requestAnimationFrame(tick);
        window.setTimeout(finish, duration + 900);
    }

    function wireRouteLinks() {
        let leaving = false;

        $$("a[href]").forEach((link) => {
            const href = link.getAttribute("href");
            if (!href || href.startsWith("#")) return;
            if (link.target === "_blank" || link.hasAttribute("download")) return;

            let url;
            try {
                url = new URL(link.href, window.location.href);
            } catch (error) {
                return;
            }
            if (url.origin !== window.location.origin) return;

            link.addEventListener("click", (event) => {
                if (leaving || event.defaultPrevented) return;
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                event.preventDefault();
                leaving = true;
                document.body.classList.add("is-leaving");
                try {
                    sessionStorage.setItem("eac-route-loading-done", String(Date.now()));
                } catch (error) { /* storage diblokir */ }

                const delay = reducedMotion.matches ? 20 : 520;
                window.setTimeout(() => { window.location.href = url.href; }, delay);
            });
        });
    }

    /* ── Inisialisasi ─────────────────────────────────────── */

    function init() {
        renderPlanetTable();
        initCalculator();
        initTools();
        initUnits();
        initNotes();
        initTabs();
        initClock();
        initMotion();

        const toolCount = $("#toolCount");
        if (toolCount) toolCount.textContent = String(TOOL_COUNT);

        particleField = initParticles();
        wireRouteLinks();
        bootSequence();

        window.EACWorkstation = {
            version: "25",
            toolCount: TOOL_COUNT,
            get ready() {
                return bootFinished && !document.body.classList.contains("is-booting");
            },
            calculate(expression) {
                try {
                    return { ok: true, value: evaluateExpression(expression, calcState.ans, calcState.angle) };
                } catch (error) {
                    return { ok: false, error: error.message };
                }
            },
            convert(category, from, to, value) {
                try {
                    return { ok: true, value: convertUnit(category, from, to, Number(value)) };
                } catch (error) {
                    return { ok: false, error: error.message };
                }
            },
            planets: PLANETS.map((planet) => ({ ...planet }))
        };
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init, { once: true });
    } else {
        init();
    }
})();
