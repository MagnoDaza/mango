const KEY_LENGTH = 32;
const U_COORDINATE_MASK = (1n << 255n) - 1n;
const FIELD_PRIME = (1n << 255n) - 19n;
const X25519_PKCS8_PREFIX = [
    0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x6e,
    0x04, 0x22, 0x04, 0x20
];

function toBase64(bytes: Uint8Array): string {
    return btoa(String.fromCharCode(...bytes));
}

function clampPrivateKey(bytes: Uint8Array): void {
    bytes[0] &= 248;
    bytes[31] = (bytes[31] & 127) | 64;
}

function readLittleEndian(bytes: Uint8Array): bigint {
    let result = 0n;
    for (let i = bytes.length - 1; i >= 0; i--) {
        result = (result << 8n) | BigInt(bytes[i]);
    }
    return result;
}

function square(value: bigint): bigint {
    return (value * value) % FIELD_PRIME;
}

function inverse(value: bigint): bigint {
    let result = 1n;
    for (let exponent = FIELD_PRIME - 2n; exponent > 0n; exponent >>= 1n) {
        if (exponent & 1n) {
            result = (result * value) % FIELD_PRIME;
        }
        value = square(value);
    }
    return result;
}

// shortcut: BigInt ladder is variable-time and used only for one-off browser key generation.
export function x25519(
    privateKey: Uint8Array,
    uCoordinate?: Uint8Array
): Uint8Array {
    if (
        privateKey.length !== KEY_LENGTH ||
        (uCoordinate && uCoordinate.length !== KEY_LENGTH)
    ) {
        throw new Error("X25519 requires 32-byte inputs.");
    }

    const scalarBytes = new Uint8Array(privateKey);
    clampPrivateKey(scalarBytes);
    const scalar = readLittleEndian(scalarBytes);
    const base = uCoordinate
        ? (readLittleEndian(uCoordinate) & U_COORDINATE_MASK) % FIELD_PRIME
        : 9n;

    let x = 1n;
    let z = 0n;
    let nextX = base;
    let nextZ = 1n;
    let previousBit = 0n;
    for (let bit = 254n; bit >= 0n; bit--) {
        const currentBit = (scalar >> bit) & 1n;
        if (currentBit !== previousBit) {
            [x, nextX] = [nextX, x];
            [z, nextZ] = [nextZ, z];
        }
        previousBit = currentBit;

        const sum = x + z;
        const difference = x - z;
        const sumSquared = square(sum);
        const differenceSquared = square(difference);
        const delta = sumSquared - differenceSquared;
        const crossLeft = (nextX - nextZ) * sum;
        const crossRight = (nextX + nextZ) * difference;

        nextX = square(crossLeft + crossRight);
        nextZ = (base * square(crossLeft - crossRight)) % FIELD_PRIME;
        x = (sumSquared * differenceSquared) % FIELD_PRIME;
        z = (delta * (sumSquared + 121665n * delta)) % FIELD_PRIME;
    }

    // Clamping clears bit zero, so the final ladder swap is a no-op.
    let coordinate =
        (((x * inverse(z)) % FIELD_PRIME) + FIELD_PRIME) % FIELD_PRIME;
    const result = new Uint8Array(KEY_LENGTH);
    for (let i = 0; i < result.length; i++) {
        result[i] = Number(coordinate & 255n);
        coordinate >>= 8n;
    }
    return result;
}

async function generateWithWebCrypto(subtle: SubtleCrypto) {
    const keypair = (await subtle.generateKey("X25519", true, [
        "deriveBits"
    ])) as CryptoKeyPair;
    const pkcs8 = new Uint8Array(
        await subtle.exportKey("pkcs8", keypair.privateKey)
    );
    if (
        pkcs8.length !== X25519_PKCS8_PREFIX.length + KEY_LENGTH ||
        X25519_PKCS8_PREFIX.some((byte, index) => pkcs8[index] !== byte)
    ) {
        throw new Error("Unexpected X25519 PKCS#8 private key format.");
    }

    const privateKey = pkcs8.subarray(X25519_PKCS8_PREFIX.length);
    clampPrivateKey(privateKey);
    const publicKey = await subtle.exportKey("raw", keypair.publicKey);
    return {
        publicKey: toBase64(new Uint8Array(publicKey)),
        privateKey: toBase64(privateKey)
    };
}

export async function generateKeypair(): Promise<{
    publicKey: string;
    privateKey: string;
}> {
    const crypto = globalThis.crypto;
    const subtle = crypto?.subtle;
    if (subtle) {
        try {
            return await generateWithWebCrypto(subtle);
        } catch (error) {
            if (
                !(error instanceof DOMException) ||
                error.name !== "NotSupportedError"
            ) {
                throw error;
            }
        }
    }

    if (!crypto?.getRandomValues) {
        throw new Error("Secure random number generation is unavailable.");
    }
    const privateKey = crypto.getRandomValues(new Uint8Array(KEY_LENGTH));
    clampPrivateKey(privateKey);
    return {
        publicKey: toBase64(x25519(privateKey)),
        privateKey: toBase64(privateKey)
    };
}
