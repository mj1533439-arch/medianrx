/**
 * Verification specification for Firestore Security Rules ("Dirty Dozen" Adversarial Cases).
 * Documents expected PERMISSION_DENIED outcomes for each rule boundary.
 */
export interface SecurityTestCase {
  id: string;
  title: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED' | 'ALLOWED';
  rationale: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    title: 'Non-admin attempts self-assigned admin role on signup',
    collectionPath: '/users/{uid}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'Users create rule enforces role == "seller" unless already isAdmin().'
  },
  {
    id: 'DD-02',
    title: 'Seller attempts to reactivate own suspended status',
    collectionPath: '/users/{uid}',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'Only isAdmin() can modify role or status fields.'
  },
  {
    id: 'DD-03',
    title: 'Shadow update with ghost field on user profile',
    collectionPath: '/users/{uid}',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'isValidUser() enforces keys().hasOnly(...) and affectedKeys().hasOnly(...).'
  },
  {
    id: 'DD-04',
    title: 'Seller A reads Seller B private PII document',
    collectionPath: '/users/{otherUid}/private/info',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'PII subcollection strictly checks isOwner(userId) || isAdmin().'
  },
  {
    id: 'DD-05',
    title: 'Unverified email user attempts database write',
    collectionPath: '/sales/{saleId}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'isVerified() requires request.auth.token.email_verified == true.'
  },
  {
    id: 'DD-06',
    title: 'Document ID poisoning with invalid characters',
    collectionPath: '/medicines/bad$id!',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'isValidId() restricts IDs to ^[a-zA-Z0-9_\\-]+$ and <= 128 chars.'
  },
  {
    id: 'DD-07',
    title: 'Backdated createdAt timestamp forgery',
    collectionPath: '/sales/{saleId}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'incoming().createdAt == request.time enforced on create.'
  },
  {
    id: 'DD-08',
    title: 'Seller attempts to lower medicine unitPrice',
    collectionPath: '/medicines/{medicineId}',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'Seller update only permits stockQty and updatedAt.'
  },
  {
    id: 'DD-09',
    title: 'Seller attempts to inflate stockQty',
    collectionPath: '/medicines/{medicineId}',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'Seller update requires incoming().stockQty < existing().stockQty.'
  },
  {
    id: 'DD-10',
    title: 'Seller lists all sales across other sellers',
    collectionPath: '/sales',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'allow list requires isAdmin() || resource.data.sellerId == request.auth.uid.'
  },
  {
    id: 'DD-11',
    title: 'Orphaned sale line item without parent sale',
    collectionPath: '/sales/{saleId}/items/{itemId}',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'existsAfter and getAfter enforce atomic parent sale creation.'
  },
  {
    id: 'DD-12',
    title: 'Attempt to delete completed sales invoice',
    collectionPath: '/sales/{saleId}',
    operation: 'delete',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'Sales audit log prohibits deletes via allow delete: if false.'
  }
];
