import { hindi } from './hi'

const key = 'tillwise-language'
function preference() {
  try {
    return localStorage.getItem(key) === 'hi' ? 'hi' : 'en'
  } catch {
    return 'en'
  }
}

export let language = preference()

export function switchLanguage() {
  language = language === 'hi' ? 'en' : 'hi'
  try {
    localStorage.setItem(key, language)
  } catch {
    // A full or disabled store must not prevent a session-only language change.
  }
}

// Translate display strings only. Names, notes, IDs and stored records stay untouched.
export function t(text: string): string {
  if (language === 'en') return text
  if (Object.hasOwn(hindi, text)) return hindi[text]
  const diff = /^(Cash|UPI) is (₹[\d,.]+) (short|over)$/.exec(text)
  if (diff) return t(diff[1]) + ' में ' + diff[2] + ' ' + t(diff[3])
  const groups = /^(\d+) unverified receipt groups?$/.exec(text)
  if (groups) return groups[1] + ' रसीद समूह जाँचना बाकी'
  const row = /^Row (\d+) · (.+)$/.exec(text)
  if (row) return 'पंक्ति ' + row[1] + ' · ' + t(row[2])
  const date = /^Select a file for ([\d-]+)\.$/.exec(text)
  if (date) return date[1] + ' की फ़ाइल चुनें।'
  const credit =
    /^Check collections for (.+) on (.+)\. They cannot exceed recorded credit\.$/.exec(
      text,
    )
  if (credit)
    return credit[1] + ' · ' + credit[2] + ' को वसूली उधार से ज़्यादा नहीं हो सकती।'
  const stock = /^Only ([\d.]+) (\w+) in stock\.$/.exec(text)
  if (stock) return 'सिर्फ़ ' + stock[1] + ' ' + t(stock[2]) + ' स्टॉक में है।'
  const purchase =
    /^Insufficient stock for (.+)\. Check sales before removing a purchase\.$/.exec(
      text,
    )
  if (purchase) return purchase[1] + ' का स्टॉक कम है। खरीद हटाने से पहले बिक्री जाँचें।'
  return text
}
