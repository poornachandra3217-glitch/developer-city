import { categories } from '../lib/model.js';
import { provider, pathFor, readCategory, saveCategory } from '../lib/github.js';
const repo = provider();
for (const category of categories) {
  if (await repo.get(pathFor(category))) {
    console.log('Kept existing ' + category);
    continue;
  }
  const {records} = await readCategory(category);
  await saveCategory(category,repo,records,null,'Initialize ' + category);
  console.log('Initialized ' + category);
}
