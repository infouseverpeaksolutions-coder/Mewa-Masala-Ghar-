const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config({ path: path.join(process.cwd(), 'server/.env') });
dotenv.config();

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const NEW_ADDRESS = 'Sukh Santi Tower, Bhajpa Festival Ke Pass, Manali Fashion Road';

async function main() {
  console.log('--- UPDATING FOOTER ADDRESS & REPLACING AATAA WITH SANDHANA (GROCERY) ---');

  // 1. Update Address Setting
  const existingAddr = await prisma.setting.findFirst({ where: { key: 'address' } });
  if (existingAddr) {
    await prisma.setting.update({
      where: { id: existingAddr.id },
      data: { value: NEW_ADDRESS },
    });
    console.log(`Updated setting: address -> ${NEW_ADDRESS}`);
  } else {
    await prisma.setting.create({
      data: { key: 'address', value: NEW_ADDRESS, group: 'contact' },
    });
    console.log(`Created setting: address -> ${NEW_ADDRESS}`);
  }

  // 2. Replace Aataa (Flour) category with Sandhana (Grocery)
  const sandhanaCat = await prisma.category.findUnique({ where: { slug: 'sandhana-grocery' } });
  const aataaCat = await prisma.category.findFirst({
    where: {
      OR: [
        { slug: 'aataa-flour' },
        { slug: 'specialty-flours' },
        { name: { contains: 'Aataa' } },
        { name: { contains: 'Aata' } },
      ],
    },
  });

  if (sandhanaCat && aataaCat && sandhanaCat.id !== aataaCat.id) {
    // Reassign products from legacy Aataa category to Sandhana (Grocery), then delete legacy
    const moved = await prisma.product.updateMany({
      where: { categoryId: aataaCat.id },
      data: { categoryId: sandhanaCat.id },
    });
    await prisma.category.delete({ where: { id: aataaCat.id } });
    console.log(`Merged ${moved.count} products into existing Sandhana (Grocery) and removed legacy Aataa category.`);
  } else if (aataaCat) {
    const updated = await prisma.category.update({
      where: { id: aataaCat.id },
      data: {
        name: 'Sandhana (Grocery)',
        slug: 'sandhana-grocery',
        description: 'Traditional sandhana, pickles, papad, grains, and daily grocery essentials.',
      },
    });
    console.log(`Renamed category '${aataaCat.name}' -> '${updated.name}' (slug: ${updated.slug})`);
  } else if (!sandhanaCat) {
    const foodsStore = await prisma.store.findFirst({ where: { slug: 'foods' } });
    const mewaBrand = await prisma.brand.findFirst({ where: { slug: 'mewa-masala-ghar' } });
    if (foodsStore) {
      const created = await prisma.category.create({
        data: {
          name: 'Sandhana (Grocery)',
          slug: 'sandhana-grocery',
          storeId: foodsStore.id,
          brandId: mewaBrand?.id || null,
          displayOrder: 5,
          image: '/categories/flour_aata.jpg',
          description: 'Traditional sandhana, pickles, papad, grains, and daily grocery essentials.',
        },
      });
      console.log(`Created category '${created.name}' (slug: ${created.slug})`);
    }
  } else {
    console.log('Sandhana (Grocery) category is already up to date.');
  }

  console.log('\n--- SUCCESS: Address and Sandhana (Grocery) category updated! ---');
}

main()
  .catch((err) => {
    console.error('Error running update script:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
