// Loyalty points GraphQL documents (*.ctp.graphql) are imported as DocumentNode.
// The generated @types-extensions/graphql-ctp only covers the starter's documents.
declare module '*.ctp.graphql' {
  import type { DocumentNode } from 'graphql';
  const document: DocumentNode;
  export default document;
}
