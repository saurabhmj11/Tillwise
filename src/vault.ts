const encoder = new TextEncoder()
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
function base64(b: Uint8Array) {
  let raw = ''
  for (let i = 0; i < b.length; i += 8192)
    raw += String.fromCharCode(...b.subarray(i, i + 8192))
  return btoa(raw)
}
async function derive(password: string, salt: Uint8Array<ArrayBuffer>) {
  if (password.length < 12) throw Error('Use at least 12 characters.')
  const master = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    master,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
export async function protect(raw: string, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await derive(password, salt),
    encoder.encode(raw),
  )
  return JSON.stringify({
    format: 'tillwise-protected-1',
    salt: base64(salt),
    iv: base64(iv),
    data: base64(new Uint8Array(encrypted)),
  })
}
export async function unpack(raw: string, password: string) {
  const v = JSON.parse(raw)
  if (v?.format !== 'tillwise-protected-1') return v
  const iv = bytes(v.iv),
    salt = bytes(v.salt)
  if (iv.length !== 12 || salt.length !== 16) throw Error()
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    await derive(password, salt),
    bytes(v.data),
  )
  return JSON.parse(new TextDecoder().decode(decrypted))
}
