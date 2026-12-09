import { getStoryCatalog } from '../../lib/story-catalog';
export async function GET() {
  return Response.json(await getStoryCatalog());
}
