// Server-side Hasura GraphQL client — same pattern as src/actions/index.ts,
// but throws plain Errors so plain API routes (not Astro actions) can use it.

export async function fetchHasura(query: string, variables?: Record<string, unknown>) {
  const response = await fetch(import.meta.env.HASURA_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-hasura-admin-secret': import.meta.env.HASURA_ADMIN_SECRET,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error('Network response from Hasura was not ok');
  }

  const result: any = await response.json();
  if (result.errors) {
    console.error('Hasura Error:', JSON.stringify(result.errors, null, 2));
    throw new Error(result.errors[0]?.message || 'A database error occurred.');
  }
  return result.data;
}
