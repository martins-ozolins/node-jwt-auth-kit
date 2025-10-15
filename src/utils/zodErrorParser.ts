export default function flattenFieldErrors(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  zodError: any
): Record<string, string> {
  const { fieldErrors } = zodError.flatten();
  const out: Record<string, string> = {};
  for (const [key, arr] of Object.entries(fieldErrors)) {
    const messages = arr as string[] | undefined;
    if (messages?.length) {
      out[key] = messages[0];
    }
  }
  return out;
}
