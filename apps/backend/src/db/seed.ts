import { eq } from "drizzle-orm";
import UserManager, { UserCreateError } from "../api/UserManager";
import { db } from "./index";
import { Schema, type Items } from "@storage/database";
import { Logger } from "../lib/Logger";

const logger = new Logger("Database Seeder");

export default async () => {
  await db.delete(Schema.users);
  await db.delete(Schema.items);
  await db.delete(Schema.shoppingItems);
  await db.delete(Schema.auditLog);

  // Create admin user
  const adminUserResult = await UserManager.createUser({
    email: "admin@storage.jospace.de",
    name: "Admin User",
    password: "admin123",
  });

  if (adminUserResult && !UserCreateError.isSameError(adminUserResult)) {
    // Find the created user and update their role to admin
    const [adminUser] = await db.select().from(Schema.users).where(eq(Schema.users.email, "admin@storageapp.com"));
    if (adminUser) {
      await db.update(Schema.users).set({ role: "ADMIN" }).where(eq(Schema.users.id, adminUser.id));
    }
  }

  // Create regular users
  await UserManager.createUser({
    email: "jonas@jospace.de",
    name: "Jonas",
    password: "secret",
    role: "ADMIN",
  });

  await UserManager.createUser({
    email: "max.musterman@example.com",
    name: "Max Musterman",
    password: "Secure!Password",
  });

  await UserManager.createUser({
    email: "Jon.Doe@example.com",
    name: "Jon Doe",
    password: "4321",
  });

  async function findOrCreateLocation(locationName: string) {
    const [location] = await db.select().from(Schema.locations).where(eq(Schema.locations.name, locationName));
    if (location) {
      return location;
    }

    if (!location) {
      const [location] = await db.insert(Schema.locations).values({ name: locationName }).returning();
      return location!;
    }
  }

  async function insertItems(itemsToInsert: { name: string; weight: string; location: string; amount: number; minimum: number; subtype?: string }[]) {
    const items: Omit<Items, "id">[] = [];

    const locations = new Map<string, number>();
    const getLocation = async (name: string): Promise<number> => {
      if (!locations.has(name)) {
        const location = await findOrCreateLocation(name);
        locations.set(name, location!.id);
      }
      return locations.get(name)!;
    };

    for await (const item of itemsToInsert) {
      const locationId = await getLocation(item.location);

      items.push({
        name: item.name,
        amount: item.amount,
        minimum: item.minimum,
        weight: item.weight,
        locationId,
        subtype: item.subtype ?? null,
      });
    }

    await db.insert(Schema.items).values(items);
  }

  // Add items with low stock to test notifications
  await insertItems([
    { name: "Milk", weight: "1L", location: "Fridge", amount: 0, minimum: 2 },
    { name: "Bread", weight: "500g", location: "Pantry", amount: 1, minimum: 3 },
    { name: "Eggs", weight: "10g", location: "Fridge", amount: 12, minimum: 6 },
    { name: "Butter", weight: "250g", location: "Fridge", amount: 0, minimum: 1 },
    { name: "Cheese", weight: "200g", subtype: "Cheddar", location: "Fridge", amount: 3, minimum: 2 },
    { name: "Cheese", weight: "150g", subtype: "Mozzarella", location: "Fridge", amount: 2, minimum: 1 },
    { name: "Yogurt", weight: "500g", location: "Fridge", amount: 4, minimum: 2 },
    { name: "Orange Juice", weight: "1L", location: "Fridge", amount: 1, minimum: 2 },
    { name: "Apple Juice", weight: "1L", location: "Pantry", amount: 3, minimum: 2 },
    { name: "Chicken Breast", weight: "500g", location: "Freezer", amount: 2, minimum: 2 },
    { name: "Ground Beef", weight: "500g", location: "Freezer", amount: 0, minimum: 1 },
    { name: "Salmon", weight: "300g", location: "Freezer", amount: 1, minimum: 1 },
    { name: "Rice", weight: "1kg", location: "Pantry", amount: 2, minimum: 1 },
    { name: "Pasta", weight: "500g", subtype: "Spaghetti", location: "Pantry", amount: 3, minimum: 2 },
    { name: "Pasta", weight: "500g", subtype: "Penne", location: "Pantry", amount: 2, minimum: 2 },
    { name: "Tomato Sauce", weight: "400g", location: "Pantry", amount: 4, minimum: 2 },
    { name: "Olive Oil", weight: "500ml", location: "Pantry", amount: 1, minimum: 1 },
    { name: "Salt", weight: "500g", location: "Pantry", amount: 1, minimum: 1 },
    { name: "Pepper", weight: "100g", location: "Pantry", amount: 1, minimum: 1 },
    { name: "Garlic", weight: "100g", location: "Pantry", amount: 0, minimum: 1 },
    { name: "Onions", weight: "1kg", location: "Pantry", amount: 5, minimum: 3 },
    { name: "Potatoes", weight: "2kg", location: "Pantry", amount: 4, minimum: 2 },
    { name: "Carrots", weight: "500g", location: "Fridge", amount: 3, minimum: 2 },
    { name: "Broccoli", weight: "300g", location: "Fridge", amount: 1, minimum: 1 },
    { name: "Spinach", weight: "200g", location: "Fridge", amount: 0, minimum: 1 },
    { name: "Apples", weight: "1kg", location: "Fridge", amount: 6, minimum: 3 },
    { name: "Bananas", weight: "1kg", location: "Pantry", amount: 4, minimum: 3 },
    { name: "Oranges", weight: "1kg", location: "Fridge", amount: 3, minimum: 2 },
    { name: "Strawberries", weight: "250g", location: "Fridge", amount: 0, minimum: 1 },
    { name: "Coffee", weight: "250g", subtype: "Ground", location: "Pantry", amount: 1, minimum: 1 },
    { name: "Tea", weight: "100g", subtype: "Green", location: "Pantry", amount: 2, minimum: 1 },
    { name: "Tea", weight: "100g", subtype: "Black", location: "Pantry", amount: 1, minimum: 1 },
    { name: "Sugar", weight: "1kg", location: "Pantry", amount: 1, minimum: 1 },
    { name: "Flour", weight: "1kg", location: "Pantry", amount: 2, minimum: 1 },
    { name: "Baking Powder", weight: "200g", location: "Pantry", amount: 1, minimum: 1 },
    { name: "Chocolate", weight: "100g", subtype: "Dark", location: "Pantry", amount: 3, minimum: 2 },
    { name: "Chocolate", weight: "100g", subtype: "Milk", location: "Pantry", amount: 2, minimum: 2 },
    { name: "Ice Cream", weight: "500ml", subtype: "Vanilla", location: "Freezer", amount: 1, minimum: 1 },
    { name: "Frozen Pizza", weight: "350g", location: "Freezer", amount: 2, minimum: 1 },
  ]);

  const item = await db.query.items.findFirst();
  if (item) {
    await db.insert(Schema.shoppingItems).values({
      itemId: item.id,
      amount: 2,
    });
  }

  logger.debug("✅ Database seeded with test data");
  logger.debug("   - Admin user: admin@storageapp.com (password: admin123)");
  logger.debug("   - Regular users: jonas@jospace.de, max.musterman@example.com, Jon.Doe@example.com");
  logger.debug("   - Items with various stock levels for testing");
};
