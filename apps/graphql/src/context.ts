export interface GraphQLContext {
  user: { id: number; email: string } | null;
}
