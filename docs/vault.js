"use strict";
// Both PINs unlock the same random secret. Only encrypted envelopes are shipped.
// Format: salt (16 bytes), GCM nonce (12), wrapped secret including the tag.
const openVault = (() => {
  const envelopes = [
    "2p4cIY7PCP6IMNN+/mWWy2t8iWZPTcchTZ0hRM6V0dtRbLQs2R1Jzol2tKagF4IlPfYVG6An/k9Gt8AcswA6vGH/MTRosi+QogNnQQ==",
    "cGVKVJPU92GfEPeux+xJEiaRDkM6sWzO9nFjwvDS2sAcOzLsAmaEIHFHsTShYddIqc+2cJ5TJ0EejUf8igH+3dRsqnt4+c7NqKu6fw==",
  ];
  const enc = new TextEncoder();
  const dec = new TextDecoder("utf-8", { fatal: true });
  const from64 = (str) =>
    Uint8Array.from(atob(str), (char) => char.charCodeAt(0));
  function to64(bytes) {
    let str = "";
    for (let i = 0; i < bytes.length; i += 8192)
      str += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(str);
  }
  const random = (size) => crypto.getRandomValues(new Uint8Array(size));
  return async function openVault(code) {
    const subtle = crypto.subtle;
    const slot = from64(envelopes[code.length === 6 ? 0 : 1]);
    const input = await subtle.importKey(
      "raw",
      enc.encode(code),
      "PBKDF2",
      false,
      ["deriveKey"],
    );
    const pinKey = await subtle.deriveKey(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        iterations: 600000,
        salt: slot.slice(0, 16),
      },
      input,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"],
    );
    let raw;
    try {
      raw = await subtle.decrypt(
        { name: "AES-GCM", iv: slot.slice(16, 28) },
        pinKey,
        slot.slice(28),
      );
    } catch {
      return null;
    }
    const secret = await subtle.importKey("raw", raw, "HKDF", false, [
      "deriveKey",
    ]);
    new Uint8Array(raw).fill(0);
    // Each save and each portable backup gets a new salt, key and nonce.
    const derive = (salt) =>
      subtle.deriveKey(
        {
          name: "HKDF",
          hash: "SHA-256",
          salt,
          info: enc.encode("posle-zvonka/v2"),
        },
        secret,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"],
      );
    return {
      async seal(data) {
        const salt = random(16),
          iv = random(12);
        const box = await subtle.encrypt(
          { name: "AES-GCM", iv },
          await derive(salt),
          enc.encode(JSON.stringify(data)),
        );
        return {
          version: 2,
          salt: to64(salt),
          iv: to64(iv),
          box: to64(new Uint8Array(box)),
        };
      },
      async read(record) {
        if (record?.version === 1) return record; // Legacy plaintext, validated by the caller.
        if (record?.version !== 2) throw Error();
        const iv = from64(record.iv),
          salt = from64(record.salt);
        if (iv.length !== 12 || salt.length !== 16) throw Error();
        const plain = await subtle.decrypt(
          { name: "AES-GCM", iv },
          await derive(salt),
          from64(record.box),
        );
        return JSON.parse(dec.decode(plain));
      },
    };
  };
})();
