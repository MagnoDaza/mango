import assert from "node:assert/strict";
import { createPrivateKey, createPublicKey } from "node:crypto";
import { test } from "node:test";

// Node's native TypeScript loader needs the extension at runtime.
const keyModulePath = "./wireguardKeys.ts";
const { generateKeypair, x25519 } = (await import(
    keyModulePath
)) as typeof import("./wireguardKeys");

function derivePublicKey(rawPrivateKey: Buffer): Buffer {
    const privateKey = createPrivateKey({
        key: Buffer.concat([
            Buffer.from("302e020100300506032b656e04220420", "hex"),
            rawPrivateKey
        ]),
        format: "der",
        type: "pkcs8"
    });
    return createPublicKey(privateKey)
        .export({ format: "der", type: "spki" })
        .subarray(-32);
}

test("X25519 matches both RFC 7748 section 5.2 scalar-multiplication vectors", () => {
    const vectors = [
        [
            "a546e36bf0527c9d3b16154b82465edd62144c0ac1fc5a18506a2244ba449ac4",
            "e6db6867583030db3594c1a424b15f7c726624ec26b3353b10a903a6d0ab1c4c",
            "c3da55379de9c6908e94ea4df28d084f32eccf03491c71f754b4075577a28552"
        ],
        [
            "4b66e9d4d1b4673c5ad22691957d6af5c11b6421e0ea01d42ca4169e7918ba0d",
            "e5210f12786811d3f4b7959d0538ae2c31dbe7106fc03c3efc4cd549c715a493",
            "95cbde9476e8907d7aade45cb4b873f88b595a68799fa152e6f8f7647aac7957"
        ]
    ];
    for (const [scalar, u, expected] of vectors) {
        const output = x25519(Buffer.from(scalar, "hex"), Buffer.from(u, "hex"));
        assert.equal(Buffer.from(output).toString("hex"), expected);
    }
});

test("X25519 derives the RFC 7748 section 6.1 Alice and Bob public keys", () => {
    const vectors = [
        [
            "77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a",
            "8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a"
        ],
        [
            "5dab087e624a8a4b79e17f8b83800ee66f3bb1292618b6fd1c2f8b27ff88e0eb",
            "de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f"
        ]
    ];
    for (const [scalar, expected] of vectors) {
        const privateKey = Buffer.from(scalar, "hex");
        assert.equal(Buffer.from(x25519(privateKey)).toString("hex"), expected);
        assert.equal(derivePublicKey(privateKey).toString("hex"), expected);
    }
});

const browserCrypto = globalThis.crypto;
const randomOnly = {
    getRandomValues: browserCrypto.getRandomValues.bind(browserCrypto)
};
const keygenCases = [
    {
        name: "WebCrypto clamps the exported private key",
        iterations: 1,
        crypto: {
            subtle: {
                generateKey: browserCrypto.subtle.generateKey.bind(
                    browserCrypto.subtle
                ),
                async exportKey(format: "pkcs8" | "raw", key: CryptoKey) {
                    const exported = await browserCrypto.subtle.exportKey(
                        format,
                        key
                    );
                    if (format === "pkcs8") {
                        const bytes = new Uint8Array(exported);
                        bytes[16] |= 7;
                        bytes[47] = (bytes[47] & 63) | 128;
                    }
                    return exported;
                }
            }
        }
    },
    {
        name: "Fallback without SubtleCrypto generates 50 clamped keypairs matching Node crypto",
        iterations: 50,
        crypto: randomOnly
    },
    {
        name: "Fallback generates clamped keys when WebCrypto reports NotSupportedError",
        iterations: 1,
        crypto: {
            ...randomOnly,
            subtle: {
                async generateKey() {
                    throw new DOMException(
                        "Unsupported X25519",
                        "NotSupportedError"
                    );
                }
            }
        }
    }
];

for (const { name, iterations, crypto } of keygenCases) {
    test(name, async (t) => {
        const original = Object.getOwnPropertyDescriptor(globalThis, "crypto")!;
        t.after(() => {
            Object.defineProperty(globalThis, "crypto", original);
        });
        Object.defineProperty(globalThis, "crypto", {
            configurable: true,
            value: crypto
        });

        for (let i = 0; i < iterations; i++) {
            const { publicKey, privateKey } = await generateKeypair();
            for (const key of [publicKey, privateKey]) {
                assert.match(key, /^[A-Za-z0-9+/]{43}=$/);
                const raw = Buffer.from(key, "base64");
                assert.equal(raw.length, 32);
                assert.equal(raw.toString("base64"), key);
            }

            const rawPrivateKey = Buffer.from(privateKey, "base64");
            assert.equal(rawPrivateKey[0] & 7, 0);
            assert.equal(rawPrivateKey[31] & 192, 64);
            assert.deepEqual(
                Buffer.from(publicKey, "base64"),
                derivePublicKey(rawPrivateKey)
            );
        }
    });
}
