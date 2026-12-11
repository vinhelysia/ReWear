export function garmentKey(category: string, size: string) {
  const type = category.trim().normalize("NFC").replace(/\s+/g," ").toLocaleLowerCase("vi");
  const normalizedSize = size.trim().toUpperCase().replace(/^(\d+)\s*CM\.?$/,"$1");
  return JSON.stringify([type, normalizedSize]);
}
