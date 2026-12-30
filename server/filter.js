// A small word filter for chat, names and game titles. It is NOT perfect:
// if you open your server to strangers, you need real moderation too.
const BAD = ['fuck', 'shit', 'bitch', 'cunt', 'nigger', 'nigga', 'faggot', 'retard', 'whore', 'slut', 'porn', 'penis', 'vagina', 'dick', 'pussy', 'asshole', 'bastard', 'kys', 'rape'];
const SWAP = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
export function filterText(text) {
  text = String(text)
    .replace(/(https?:\/\/|www\.)\S+/gi, '####')                 // links
    .replace(/[\w.+-]+@[\w-]+\.\w+/g, '####')                     // emails
    .replace(/(?:\d[\s().-]?){7,}/g, '#### ');                    // phone numbers
  return text.replace(/\S+/g, w => {
    const plain = w.toLowerCase().replace(/[013457@$!]/g, c => SWAP[c]).replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
    const bad = BAD.some(b => { const s = b.replace(/(.)\1+/g, '$1'); return b.length <= 4 && !['fuck', 'shit', 'cunt'].includes(b) ? plain === s || plain === s + 's' : plain.includes(s); });
    return bad ? '#'.repeat(w.length) : w;
  });
}
