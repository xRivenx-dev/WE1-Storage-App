export const typeDefs = /* GraphQL */ `
  type Query {
    items(
      search: String
      locationId: Int
      stockStatus: StockStatus
      sortBy: ItemSortField
      sortOrder: SortOrder
      page: Int
      limit: Int
    ): ItemsResult!
    item(id: Int!): Item

    shoppingItems(search: String, sortBy: ShoppingSortField, sortOrder: SortOrder): [ShoppingItem!]!
    shoppingItem(id: Int!): ShoppingItem

    users: [User!]!
    user(id: Int!): User
    me: User

    auditLog(limit: Int): [AuditLogEntry!]!

    lowStockItems: LowStockResult!

    locations: [Location!]!
  }

  type Mutation {
    createItem(input: CreateItemInput!): Item!
    updateItem(id: Int!, input: UpdateItemInput!): Item!
    deleteItem(id: Int!): Boolean!

    createShoppingItem(input: CreateShoppingItemInput!): ShoppingItem!
    updateShoppingItem(id: Int!, input: UpdateShoppingItemInput!): ShoppingItem!
    deleteShoppingItem(id: Int!): Boolean!
  }

  enum StockStatus {
    low
    out
    ok
  }

  enum ItemSortField {
    name
    amount
    subtype
    weight
    minimum
  }

  enum ShoppingSortField {
    itemName
    amount
    itemAmount
  }

  enum SortOrder {
    asc
    desc
  }

  enum UserRole {
    ADMIN
    USER
  }

  enum AuditAction {
    CREATE
    UPDATE
    DELETE
  }

  type Location {
    id: Int!
    name: String!
    description: String
    createdAt: String!
  }

  type Item {
    id: Int!
    name: String!
    weight: String!
    subtype: String
    amount: Int!
    locationId: Int
    location: String
    minimum: Int
  }

  type ItemsResult {
    items: [Item!]!
    pagination: Pagination!
    facets: Facets!
  }

  type Pagination {
    page: Int!
    limit: Int!
    totalItems: Int!
    totalPages: Int!
  }

  type Facets {
    locations: [FacetCount!]!
    stockStatus: [StockFacetCount!]!
    totalCount: Int!
  }

  type FacetCount {
    value: String!
    count: Int!
  }

  type StockFacetCount {
    value: StockStatus!
    count: Int!
  }

  type ShoppingItem {
    id: Int!
    amount: Int!
    itemId: Int!
    item: Item
    itemName: String!
    itemAmount: Int!
  }

  type User {
    id: Int!
    email: String!
    name: String!
    role: UserRole!
  }

  type AuditLogEntry {
    id: Int!
    timestamp: String!
    userId: Int
    action: AuditAction!
    tableName: String!
    recordId: Int
    oldValue: String
    newValue: String
  }

  type LowStockResult {
    items: [LowStockItem!]!
    statistics: LowStockStatistics!
  }

  type LowStockItem {
    id: Int!
    name: String!
    locationId: Int
    location: String
    amount: Int!
    minimum: Int!
  }

  type LowStockStatistics {
    totalLowStockItems: Int!
    criticalItems: Int!
    itemsByLocation: [LocationCount!]!
  }

  type LocationCount {
    locationId: Int!
    location: String!
    count: Int!
  }

  input CreateItemInput {
    name: String!
    weight: String!
    subtype: String
    amount: Int
    locationId: Int
    minimum: Int
  }

  input UpdateItemInput {
    name: String
    weight: String
    subtype: String
    amount: Int
    locationId: Int
    minimum: Int
  }

  input CreateShoppingItemInput {
    itemId: Int!
    amount: Int
  }

  input UpdateShoppingItemInput {
    amount: Int
    itemId: Int
  }
`;
