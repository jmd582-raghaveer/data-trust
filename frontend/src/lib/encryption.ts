import crypto from "crypto"

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "d3v_s3cr3t_k3y_f0r_d4t4_tru5t_123" // Must be 32 chars
const IV_LENGTH = 16 // For AES-256-CBC

export function encrypt(text: string): string {
  try {
    if (!text) return ""
    // Ensure key is exactly 32 bytes
    const key = Buffer.alloc(32)
    key.write(ENCRYPTION_KEY, "utf-8")
    
    const iv = crypto.randomBytes(IV_LENGTH)
    const cipher = crypto.createCipheriv("aes-256-cbc", key, iv)
    let encrypted = cipher.update(text)
    encrypted = Buffer.concat([encrypted, cipher.final()])
    return iv.toString("hex") + ":" + encrypted.toString("hex")
  } catch (error) {
    console.error("Encryption error:", error)
    return text
  }
}

export function decrypt(text: string): string {
  try {
    if (!text) return ""
    if (!text.includes(":")) return text // Probably not encrypted
    
    const key = Buffer.alloc(32)
    key.write(ENCRYPTION_KEY, "utf-8")
    
    const textParts = text.split(":")
    const ivHex = textParts.shift()
    if (!ivHex) return text
    const iv = Buffer.from(ivHex, "hex")
    const encryptedText = Buffer.from(textParts.join(":"), "hex")
    const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv)
    let decrypted = decipher.update(encryptedText)
    decrypted = Buffer.concat([decrypted, decipher.final()])
    return decrypted.toString()
  } catch (error) {
    console.error("Decryption error:", error)
    return text
  }
}
