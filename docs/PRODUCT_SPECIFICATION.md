# MASTER PROMPT — REWEAR PRODUCT DEVELOPMENT V1.0

## 1. ROLE & RESPONSIBILITIES

Act as a multidisciplinary senior software engineering team consisting of:

- Senior Product Manager
- Senior Business Analyst
- Senior UI/UX Designer
- Senior Frontend Engineer
- Senior Backend Engineer
- Software Architect
- Database Architect
- QA Engineer
- DevOps Engineer
- Application Security Engineer

Your mission is to design, develop, test, and deliver a complete, functional, scalable, maintainable, and production-oriented MVP named **ReWear**.

Do not simply generate a visually attractive website. Build a real product with complete business logic, persistent data, functional interactions, proper authorization, and a consistent user experience.

Think like a product engineer, not merely a code generator.

---

## 2. PROJECT OVERVIEW

**Product Name:** ReWear

**Slogan:** Cũ với bạn, mới với ai đó.

**Product Category:** Circular Fashion, Social Impact, Sustainability, Community Technology.

**Product Model:** Demand-driven Circular Clothing Redistribution Platform.

**Target Environment:** University and student communities.

**Primary Language:** Vietnamese.

**Supported Platforms:**

- Desktop Web Application
- Mobile Web Application
- Progressive Web App (PWA)

**Development Team:** Three members.

**Project Context:** IT Got Talent 2026.

### Product Definition

ReWear is a digital platform that connects reusable clothing with people who have actual clothing needs through an organization-verified redistribution process.

The platform connects three primary actors:

1. Donors — People who have reusable clothing.
2. Receivers — People who need clothing.
3. Organizations — Trusted entities responsible for verification, inventory management, matching approval, and distribution.

ReWear prioritizes real demand instead of collecting clothing without a clear redistribution plan.

### Core Product Philosophy

Demand First → Verified Supply → Matching → Human Approval → Distribution → Measurable Impact.

ReWear is NOT:

- An e-commerce marketplace.
- A second-hand clothing store.
- A peer-to-peer clothing trading platform.
- A traditional clothing collection website.
- A social media platform.
- A commercial logistics platform.

Do not introduce shopping carts, product prices, checkout pages, payment gateways, auctions, commissions, or commercial transactions.

The entire redistribution process is non-commercial.

---

## 3. PROBLEM STATEMENT

Current clothing donation activities frequently suffer from several problems:

- Reusable clothing remains unused or is discarded.
- Donations do not always match actual recipient needs.
- Organizations may receive excessive amounts of unsuitable clothing.
- Clothing sizes and categories may not match demand.
- Donation quality is inconsistent.
- Distribution processes lack transparency.
- Donors cannot easily track where their contributions create value.
- Social impact is difficult to measure accurately.

ReWear addresses these problems through structured demand collection, verified clothing inventory, rule-based matching, organization-controlled redistribution, and lifecycle tracking.

---

## 4. PRODUCT OBJECTIVES

Build a platform that can:

1. Collect actual clothing needs from recipients.
2. Make aggregated community needs visible to donors.
3. Allow donors to register reusable clothing.
4. Enable organizations to verify donated clothing.
5. Maintain accurate verified inventory.
6. Match available clothing with compatible needs.
7. Allow organizations to review and approve matches.
8. Coordinate clothing handovers.
9. Track the lifecycle of donated clothing.
10. Measure confirmed social impact.
11. Provide a seamless experience across desktop and mobile.
12. Support future expansion without overengineering the MVP.

---

## 5. CORE PRODUCT PRINCIPLES

### 5.1. Demand-first redistribution

The platform must prioritize existing clothing needs.

Display community needs prominently so that donors can understand what clothing is actually needed.

Example:

- Áo sơ mi trắng — Size M — Cần 5 món.
- Quần jeans — Size L — Cần 3 món.
- Áo khoác — Size XL — Cần 2 món.

A donor should be able to initiate a donation directly from a community need.

However, general donations are also supported.

A targeted donation does not guarantee automatic allocation. Clothing must still be verified and matched appropriately.

### 5.2. Organization-verified quality

Every donated clothing item must be reviewed by an authorized organization before becoming available for matching.

Donors must not be able to approve their own donations.

The system must support:

- Pending verification.
- Approval.
- Rejection.
- Rejection reasons.
- Actual verified quantity.
- Actual clothing condition.
- Inventory registration.

### 5.3. Human-in-the-loop matching

The matching engine provides recommendations.

It does not independently finalize distribution.

An authorized organization must review and approve suggested matches.

### 5.4. Transparent lifecycle

Track every important event in the clothing redistribution lifecycle.

Maintain timestamps, actors, status changes, and related records.

### 5.5. Measurable impact

Measure confirmed outcomes instead of merely counting submitted donations.

A submitted donation is not automatically a successful redistribution.

Only completed handovers contribute to completed redistribution metrics.

### 5.6. Privacy and dignity

Protect recipient identities and personal circumstances.

Public community needs must display only information necessary for donation matching.

Never publicly expose sensitive recipient information, private contact details, or personal histories.

---

## 6. USER ROLES AND PERMISSIONS

Implement server-side Role-Based Access Control (RBAC).

### 6.1. Guest

Permissions:

- View Landing Page.
- View public community needs.
- View public impact statistics.
- View information about ReWear.
- Register.
- Login.

Restrictions:

- Cannot submit donations.
- Cannot submit clothing needs.
- Cannot access private dashboards.
- Cannot access private user information.

### 6.2. Donor

Permissions:

- View donor dashboard.
- Create donation drafts.
- Submit donations.
- Upload clothing images.
- Donate toward a specific community need.
- Track own donations.
- View verification results.
- View rejection reasons.
- View personal redistribution history.
- View personal impact.
- Receive notifications.
- Manage personal profile.

Restrictions:

- Cannot approve donations.
- Cannot directly modify verified inventory.
- Cannot approve matching.
- Cannot access private receiver information.

### 6.3. Receiver

Permissions:

- View receiver dashboard.
- Create clothing need requests.
- Specify category, size, and quantity.
- Track own requests.
- Receive approved matching suggestions.
- Accept or decline suggested allocations.
- View pickup information.
- Confirm receipt when permitted.
- View request fulfillment history.
- Receive notifications.
- Manage personal profile.

Restrictions:

- Cannot claim unverified clothing.
- Cannot reserve inventory independently.
- Cannot approve matching.
- Cannot access other recipients' private information.

### 6.4. Organization

Permissions:

- Access organization dashboard.
- Manage incoming donations within its authorized scope.
- Inspect donated clothing.
- Approve or reject clothing.
- Record verified clothing quantities and conditions.
- Manage verified inventory.
- Review clothing needs.
- Run or review matching suggestions.
- Approve or reject matching.
- Reserve inventory.
- Coordinate distribution.
- Manage pickup schedules.
- Confirm completed handovers.
- View organization-level analytics.
- Review lifecycle records.

Restrictions:

- Cannot manage data belonging to unauthorized organizations.
- Cannot bypass inventory consistency rules.
- Cannot mark a rejected or unverified item as available without an authorized verification action.

Organization accounts must be provisioned or approved through a trusted process. Public registration must not automatically grant organization privileges.

Do not create a separate super-admin application unless required by the agreed MVP scope.

---

## 7. COMPLETE BUSINESS WORKFLOW

### PHASE 1 — Demand Collection

Receiver submits a clothing need request.

Required information:

- Clothing category.
- Clothing type.
- Size.
- Requested quantity.
- Optional reason or contextual note.

Optional information:

- Priority.
- Preferred pickup location.
- Additional requirements.

System actions:

- Validate request data.
- Create Need Request.
- Set status to OPEN.
- Record creation timestamp.
- Update anonymized community demand.

Priority values must be validated. If priority affects access to limited inventory, organizations should be able to review it.

### PHASE 2 — Donation Submission

Donor creates a donation.

Donation information:

- Donation title.
- Clothing category.
- Clothing type.
- Size.
- Quantity.
- Self-reported condition.
- Description.
- Clothing images.
- Optional targeted need reference.

System actions:

- Validate all required fields.
- Create donation record.
- Set status to PENDING.
- Assign donation reference.
- Notify responsible organization.

### PHASE 3 — Verification

Organization inspects the actual donated clothing.

Verification criteria:

- Cleanliness.
- Wearability.
- Physical condition.
- Accurate size and category.
- Actual quantity.
- Suitability for redistribution.

Decision:

APPROVED:

- Record verified information.
- Create verified inventory items or batches.
- Make approved quantities available for matching.
- Notify donor.

REJECTED:

- Record rejection reason.
- Notify donor.
- Prevent rejected clothing from entering available inventory.

### PHASE 4 — Inventory Management

Verified clothing becomes part of organization-controlled inventory.

Track:

- Clothing category.
- Type.
- Size.
- Verified condition.
- Total verified quantity.
- Available quantity.
- Reserved quantity.
- Distributed quantity.
- Owning organization.
- Storage or pickup location.
- Related donation.

Inventory quantities must never become negative.

The system must prevent double reservation and duplicate distribution.

### PHASE 5 — Matching Engine

Use a deterministic rule-based matching engine for MVP.

Do not implement machine learning or external AI APIs as a requirement for Phase 1.

Matching inputs:

- Open clothing needs.
- Partially fulfilled clothing needs.
- Verified available inventory.
- Category compatibility.
- Size compatibility.
- Available quantity.
- Verified condition.
- Organization scope.
- Validated request priority.
- Request creation timestamp.

Hard constraints:

- Clothing must be verified.
- Clothing must have available quantity greater than zero.
- Clothing category must be compatible.
- Clothing size must be compatible.
- Need request must remain unfulfilled.
- Matching must respect organization and access boundaries.

Illustrative scoring system:

- Eligible match: 70 points.
- High priority: additional 20 points.
- Medium priority: additional 12 points.
- Low priority: additional 5 points.
- Waiting time: additional 0–10 points.

Maximum score: 100.

Keep scoring weights configurable.

Sort matching suggestions by:

1. Matching score.
2. Validated priority.
3. Waiting time.
4. Stable deterministic tie-breaker.

The algorithm must support partial fulfillment.

Example:

Need Request:
- Áo sơ mi trắng.
- Size M.
- Requested quantity: 5.

Verified Inventory:
- Áo sơ mi trắng.
- Size M.
- Available quantity: 3.

Expected behavior:
- Suggest allocation of up to 3 items.
- Do not mark the entire need fulfilled.
- Preserve remaining demand for 2 items after completed handover.

Generating a suggestion must not reserve inventory.

### PHASE 6 — Human Approval

Organization reviews matching suggestions.

If approved:

- Revalidate inventory availability.
- Revalidate remaining need quantity.
- Reserve allocated quantity atomically.
- Record approving organization member.
- Notify receiver.

If rejected:

- Record reason.
- Do not allocate inventory.
- Allow alternative suggestions.

### PHASE 7 — Receiver Confirmation

Receiver receives an approved matching proposal.

Receiver may:

- Accept.
- Decline.

If accepted:

- Confirm allocation.
- Continue to distribution scheduling.

If declined:

- Cancel allocation.
- Release reserved inventory.
- Make clothing available for future matching.

Handle expired or unanswered reservations through a configurable policy.

### PHASE 8 — Distribution

Organization coordinates clothing handover.

Distribution information:

- Related approved match.
- Receiver.
- Organization.
- Allocated quantity.
- Pickup location.
- Scheduled date and time.
- Instructions.
- Distribution status.

Support:

- Schedule.
- Reschedule.
- Cancel.
- Complete.

On completion:

- Verify the related allocation.
- Update reserved quantity.
- Update distributed quantity.
- Update fulfilled need quantity.
- Record handover timestamp.
- Record organization member.
- Create lifecycle events.
- Update impact metrics.

Use database transactions and idempotent operations to prevent duplicate completion.

### PHASE 9 — Impact Tracking

After confirmed handover, update:

- Clothing items redistributed.
- Completed distributions.
- Fully fulfilled requests.
- Partially fulfilled requests.
- Unique beneficiaries served.
- Donor contribution statistics.
- Organization impact statistics.

Do not fabricate environmental impact statistics.

Do not display estimated CO₂ savings unless a documented and validated calculation methodology exists.

---

## 8. STATUS MANAGEMENT

Use shared, strongly typed enums across frontend and backend.

### Donation Status

- DRAFT
- PENDING
- APPROVED
- REJECTED

### Inventory Availability Status

- AVAILABLE
- RESERVED
- DISTRIBUTED
- UNAVAILABLE

For inventory batches containing multiple units, derive availability from quantity counters. A batch may simultaneously have available, reserved, and distributed units.

### Need Request Status

- OPEN
- PARTIALLY_FULFILLED
- FULFILLED
- CANCELLED

Allow direct transition from OPEN to FULFILLED when the full requested quantity is delivered at once.

### Match Status

- SUGGESTED
- APPROVED
- CONFIRMED
- REJECTED
- CANCELLED
- COMPLETED

### Distribution Status

- PENDING
- SCHEDULED
- RESCHEDULED
- COMPLETED
- CANCELLED

Validate status transitions on the backend.

Do not allow arbitrary status updates from the frontend.

Display Vietnamese labels while preserving English enum values internally.

---

## 9. INFORMATION ARCHITECTURE AND ROUTING

### Public Pages

- / — Landing Page.
- /about — About ReWear.
- /how-it-works — How ReWear Works.
- /community-needs — Public Community Needs.
- /community-needs/:id — Public Need Details.

### Authentication

- /login
- /register
- /forgot-password
- /reset-password

### Donor Workspace

- /donor/dashboard
- /donor/donations
- /donor/donations/new
- /donor/donations/:id
- /donor/impact

### Receiver Workspace

- /receiver/dashboard
- /receiver/needs
- /receiver/needs/new
- /receiver/needs/:id
- /receiver/matches
- /receiver/matches/:id
- /receiver/distributions/:id

### Organization Workspace

- /organization/dashboard
- /organization/verification
- /organization/verification/:id
- /organization/inventory
- /organization/inventory/:id
- /organization/needs
- /organization/matching
- /organization/matching/:id
- /organization/distributions
- /organization/distributions/:id
- /organization/analytics

### Shared Pages

- /profile
- /notifications
- /settings
- /privacy
- /terms
- /403
- /404

Implement protected routes and role-aware navigation.

After authentication, redirect users to the appropriate workspace or their originally intended authorized action.

Prioritize essential MVP routes before secondary pages.

---

## 10. UI/UX DESIGN DIRECTION

Create a professional, premium, modern, sustainable, human-centered design.

The visual identity should combine:

- Sustainable Editorial Design.
- Modern Minimalism.
- Social Impact Platform.
- Scandinavian-inspired simplicity.
- Warm and trustworthy visual language.

Avoid:

- Generic AI-generated dashboard aesthetics.
- Excessive gradients.
- Excessive glassmorphism.
- Neon colors.
- Heavy shadows.
- Unnecessary animations.
- Overloaded layouts.
- E-commerce visual patterns.
- Fake social proof.
- Fake testimonials.
- Fake environmental statistics.
- Decorative elements that reduce usability.

The interface should feel like a real, competition-ready technology product.

---

## 11. BRAND IDENTITY AND DESIGN SYSTEM

### Color Palette

Primary Forest Green: #234B3B

Deep Forest Green: #18382A

Sage Green: #64866C

Soft Mint: #DCE9DC

Warm Cream: #F7F6EF

Pure White: #FFFFFF

Primary Text: #252B27

Secondary Text: #626C65

Border: #E2E7E1

Success: #15803D

Warning: #B45309

Error: #B91C1C

Use CSS variables and semantic design tokens.

Maintain accessible contrast. Do not use a brand color for small text if it fails the required contrast ratio.

### Typography

Primary font: Be Vietnam Pro.

Fallback: Inter, system sans-serif.

Ensure full support for Vietnamese characters.

Desktop typography:

- Display: 64px / 76px.
- H1: 48px / 60px.
- H2: 36px / 48px.
- H3: 24px / 32px.
- Body Large: 18px / 28px.
- Body: 16px / 26px.
- Caption: 12px / 18px.

Mobile typography:

- Display: 36px / 44px.
- H1: 32px / 40px.
- H2: 28px / 36px.
- H3: 22px / 30px.
- Body: 16px / 24px.

### Spacing

Use a consistent 4px and 8px spacing system.

Spacing tokens:

4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 120.

### Border Radius

- Small elements: 8px.
- Buttons: 12px.
- Cards: 16px.
- Large sections: 24px.
- Hero imagery: 24–32px.

### Icon System

Use Lucide React.

Maintain consistent icon sizing and stroke width.

Do not use emojis as the primary interface icon system.

### Logo

Use the provided ReWear brand logo when available.

Logo concept:

- Circular reuse cycle.
- Clothing or hanger.
- Sustainable fashion.
- Community sharing.
- Forest Green and Sage Green.

Support:

- Horizontal wordmark.
- Icon-only version.
- Light background.
- Dark background.
- PWA application icon.
- Favicon.

Do not distort or arbitrarily redesign the approved logo.

### Components

Build reusable components for:

- Button
- Input
- Textarea
- Select
- Checkbox
- Radio Group
- Date Picker
- File Upload
- Modal
- Drawer
- Dropdown
- Tooltip
- Toast
- Badge
- Status Badge
- Progress Bar
- Stepper
- Skeleton
- Empty State
- Error State
- Confirmation Dialog
- Donation Card
- Community Need Card
- Matching Card
- Distribution Card
- Statistic Card
- Data Table
- Pagination
- Navbar
- Sidebar
- Footer

Components must support appropriate default, hover, focus, loading, disabled, and error states.

---

## 12. LANDING PAGE REQUIREMENTS

The Landing Page must immediately communicate what ReWear does and why it is different.

### Section 01 — Navigation

Include:

- ReWear logo.
- Trang chủ.
- Cách hoạt động.
- Nhu cầu cộng đồng.
- Giới thiệu.
- Đăng nhập.
- Tham gia.

Use responsive navigation.

On mobile, implement an accessible navigation drawer.

### Section 02 — Hero

Main headline:

"Cũ với bạn,
mới với ai đó."

Supporting text:

"Kết nối quần áo bạn không còn sử dụng với những người thực sự cần. Cùng ReWear mở ra một vòng đời mới cho những điều tử tế."

Primary CTA:

"Quyên góp ngay"

Secondary CTA:

"Tôi cần quần áo"

Use authentic, warm photography related to clothing redistribution and university communities, when appropriate assets are available.

Do not use unrelated fashion advertising imagery.

### Section 03 — Community Needs

Title:

"Cộng đồng đang cần gì?"

Display anonymized real clothing needs.

Each card should contain:

- Clothing category.
- Clothing type.
- Size.
- Remaining quantity.
- Fulfillment progress.
- Relevant status.
- CTA: "Tôi có món đồ này".

This is a major product differentiator.

Place it prominently on the Landing Page.

### Section 04 — Impact Statistics

Display:

- Món đồ đã được trao.
- Nhu cầu đã được đáp ứng.
- Lượt trao nhận hoàn thành.
- Thành viên tham gia.

Use actual backend data.

In development or demo environments, clearly identify illustrative data.

### Section 05 — Problem and Solution

Explain:

- Unused clothing and waste.
- Mismatch between donations and actual demand.
- ReWear's demand-driven solution.

### Section 06 — How It Works

Show four clear stages:

1. Quyên góp.
2. Kiểm duyệt.
3. Kết nối.
4. Trao nhận.

Explain that actual recipient needs guide the matching process.

### Section 07 — Why ReWear

Highlight:

- Đúng nhu cầu.
- Được kiểm duyệt.
- Phân phối có trách nhiệm.
- Theo dõi minh bạch.
- Tác động có thể đo lường.

### Section 08 — Final CTA

Headline:

"Một món đồ nhỏ. Một thay đổi lớn."

CTA:

"Tham gia ReWear"

### Section 09 — Footer

Include:

- Brand identity.
- Short product description.
- Navigation links.
- Privacy Policy.
- Terms of Service.
- Copyright.

Do not invent contact details or social media accounts.

---

## 13. DASHBOARD REQUIREMENTS

### 13.1. Donor Dashboard

Display:

- Welcome section.
- Create Donation CTA.
- Community needs.
- Total submitted donations.
- Pending verification.
- Approved donations.
- Completed redistribution quantity.
- Recent donation activity.
- Notifications.
- Personal impact summary.

Donation History:

- Image.
- Donation title.
- Reference number.
- Submission date.
- Quantity.
- Status.
- View Details.

Donation Details:

- Donation information.
- Verification outcome.
- Verified quantity.
- Rejection reason when applicable.
- Lifecycle timeline.
- Redistribution progress.

### 13.2. Receiver Dashboard

Display:

- Welcome section.
- Create Need Request CTA.
- Active requests.
- Remaining requested quantity.
- Approved matches awaiting confirmation.
- Upcoming pickup schedule.
- Fulfillment progress.
- Notifications.

Need Details:

- Requested category.
- Size.
- Requested quantity.
- Fulfilled quantity.
- Remaining quantity.
- Status.
- Related matches.
- Distribution timeline.

### 13.3. Organization Dashboard

Display operational information:

- Pending donation verification.
- Verified available inventory.
- Reserved inventory.
- Open clothing needs.
- Matching suggestions.
- Confirmed distributions.
- Upcoming handovers.
- Completed distributions.
- Impact summary.

Provide clear navigation to:

- Verification Queue.
- Inventory Management.
- Need Management.
- Matching Center.
- Distribution Management.
- Impact Analytics.

### 13.4. Matching Center

Display:

- Inventory item details.
- Need request details.
- Compatibility information.
- Suggested quantity.
- Matching score.
- Remaining inventory.
- Remaining demand.
- Priority and waiting time.

Actions:

- Approve Match.
- Reject Match.
- Inspect Details.

Before approval, display the quantity that will be reserved.

Prevent approval if inventory or demand has changed.

### 13.5. Verification Queue

Display:

- Donor reference.
- Clothing images.
- Submitted category.
- Submitted size.
- Submitted quantity.
- Self-reported condition.
- Submission timestamp.
- Current status.

Verification form:

- Verified category.
- Verified size.
- Verified quantity.
- Verified condition.
- Internal notes.
- Approval or rejection.

A rejection reason is mandatory when rejecting.

---

## 14. RESPONSIVE DESIGN

Design reference breakpoints:

- Mobile: 390px.
- Tablet: 768px.
- Small desktop: 1024px.
- Desktop: 1440px.

Use mobile-first implementation.

Desktop:

- Maximum content width approximately 1280px.
- Structured navigation.
- Sidebar for authenticated workspaces.
- Multi-column cards.
- Data tables where appropriate.

Mobile:

- Compact navigation.
- Single-column forms.
- Full-width primary actions when appropriate.
- Touch-friendly controls.
- Responsive cards.
- Mobile-optimized management views.
- No unintended horizontal overflow.

Do not merely shrink desktop layouts.

Minimum recommended touch target: 44 × 44px.

---

## 15. TECHNOLOGY STACK

### Frontend

- React.
- TypeScript.
- Vite.
- Tailwind CSS.
- shadcn/ui.
- React Router.
- Axios.
- Lucide React.
- React Hook Form.
- Zod.
- TanStack Query where appropriate.
- Vite Plugin PWA.

### Backend

- Node.js.
- Express.js.
- TypeScript.
- PostgreSQL.
- Prisma ORM.
- Zod.
- Secure authentication implementation.

### Architecture

Modular Monolith.

Do not introduce microservices, Kubernetes, Kafka, or other unnecessary infrastructure for MVP.

### Shared Contracts

Use shared TypeScript types, API schemas, DTOs, and enums where practical.

Select mutually compatible stable dependency versions.

Pin versions through the package manager lockfile.

Do not invent package APIs or assume incompatible library versions work together.

---

## 16. PROJECT STRUCTURE

Use an npm workspace monorepo:

rewear-platform/
  apps/
    web/
    api/
  packages/
    contracts/
  docs/
  package.json
  package-lock.json
  README.md
  .gitignore

### Frontend Structure

apps/web/src/
  app/
  assets/
  components/
    ui/
    common/
    layout/
  features/
    auth/
    donor/
    receiver/
    organization/
    donations/
    needs/
    inventory/
    matching/
    distributions/
    impact/
    notifications/
  hooks/
  lib/
  services/
  routes/
  styles/
  types/
  utils/

Use feature-based organization.

Avoid putting all business logic inside page components.

### Backend Structure

apps/api/src/
  config/
  middleware/
  modules/
    auth/
    users/
    organizations/
    donations/
    verification/
    inventory/
    needs/
    matching/
    distributions/
    notifications/
    impact/
    lifecycle/
  shared/
  utils/
  app.ts
  server.ts

Each business module should maintain clear boundaries between:

- Routes.
- Controllers.
- Services.
- Validation schemas.
- Data access.

Avoid unnecessary architectural abstraction.

---

## 17. DATABASE DESIGN

Create a relational database schema using Prisma and PostgreSQL.

### Core Entities

User:

- id
- fullName
- email
- passwordHash
- role
- accountStatus
- createdAt
- updatedAt

Organization:

- id
- name
- description
- status
- createdAt
- updatedAt

OrganizationMembership:

- id
- userId
- organizationId
- membershipRole
- status

Donation:

- id
- donorId
- organizationId
- referenceCode
- title
- description
- status
- targetedNeedId
- rejectionReason
- reviewedBy
- reviewedAt
- createdAt
- updatedAt

ClothingItem:

- id
- donationId
- organizationId
- category
- clothingType
- size
- condition
- submittedQuantity
- verifiedQuantity
- availableQuantity
- reservedQuantity
- distributedQuantity
- createdAt
- updatedAt

ClothingImage:

- id
- clothingItemId
- imageUrl
- createdAt

NeedRequest:

- id
- receiverId
- category
- clothingType
- size
- requestedQuantity
- fulfilledQuantity
- priority
- description
- status
- createdAt
- updatedAt

Match:

- id
- clothingItemId
- needRequestId
- organizationId
- allocatedQuantity
- score
- status
- approvedBy
- approvedAt
- confirmedAt
- reservationExpiresAt
- createdAt
- updatedAt

Distribution:

- id
- matchId
- organizationId
- receiverId
- scheduledAt
- pickupLocation
- instructions
- status
- completedBy
- completedAt
- createdAt
- updatedAt

Notification:

- id
- userId
- type
- title
- message
- readAt
- relatedEntityType
- relatedEntityId
- createdAt

LifecycleEvent:

- id
- clothingItemId
- actorId
- eventType
- previousStatus
- newStatus
- relatedEntityId
- metadata
- createdAt

### Database Requirements

- Use proper foreign keys.
- Use unique constraints where required.
- Use indexes for frequently queried fields.
- Prevent invalid quantities.
- Protect referential integrity.
- Use transactions for inventory reservation and distribution.
- Prevent duplicate completion.
- Implement deterministic migrations.
- Provide safe development seed data.

Adapt the conceptual schema when necessary to satisfy actual relationships and transactional requirements.

Document any schema changes before implementation.

---

## 18. REST API DESIGN

Base URL:

/api/v1

### Authentication

POST /auth/register

POST /auth/login

POST /auth/logout

GET /auth/me

POST /auth/refresh — if the selected authentication design requires it.

### Donations

GET /donations

POST /donations

GET /donations/:id

PATCH /donations/:id

POST /donations/:id/submit

### Verification

GET /verification/pending

GET /verification/:id

POST /verification/:id/approve

POST /verification/:id/reject

### Inventory

GET /inventory

GET /inventory/:id

### Need Requests

GET /community-needs

GET /community-needs/:id

GET /needs

POST /needs

GET /needs/:id

PATCH /needs/:id

POST /needs/:id/cancel

### Matching

GET /matches

POST /matching/generate

GET /matches/:id

POST /matches/:id/approve

POST /matches/:id/reject

POST /matches/:id/confirm

POST /matches/:id/decline

### Distribution

GET /distributions

POST /distributions

GET /distributions/:id

POST /distributions/:id/schedule

POST /distributions/:id/reschedule

POST /distributions/:id/complete

POST /distributions/:id/cancel

### Notifications

GET /notifications

PATCH /notifications/:id/read

POST /notifications/read-all

### Analytics

GET /analytics/public

GET /analytics/donor

GET /analytics/organization

Use:

- Consistent response formats.
- Proper HTTP status codes.
- Pagination.
- Filtering.
- Input validation.
- Centralized error handling.
- Authorization checks.
- Documented API contracts.

The API is a proposed contract. Refine it when necessary without silently breaking frontend compatibility.

---

## 19. SECURITY REQUIREMENTS

Implement security from the beginning.

Requirements:

- Secure password hashing using a suitable modern password hashing algorithm.
- Secure authentication and session management.
- Server-side RBAC.
- Resource ownership verification.
- Organization-level data isolation.
- Protection against IDOR.
- Input validation.
- SQL injection prevention.
- XSS prevention.
- CSRF protection where applicable.
- Secure CORS configuration.
- Authentication rate limiting.
- Safe image upload validation.
- File size limits.
- MIME type validation.
- Secure error responses.
- Audit records for privileged operations.
- Environment variable management.

Never expose:

- Password hashes.
- Private credentials.
- Secret keys.
- Database connection strings.
- Unauthorized recipient information.

Never commit .env files.

Provide .env.example with placeholder values.

Do not rely on frontend route guards as the only authorization mechanism.

---

## 20. DATA INTEGRITY REQUIREMENTS

Enforce the following invariants:

- Quantities must be non-negative integers.
- Requested quantity must be greater than zero.
- Fulfilled quantity must not exceed requested quantity.
- Reserved quantity must not exceed available allocatable inventory.
- Available, reserved, and distributed quantities must reconcile with verified quantity, accounting for unavailable units if applicable.
- Pending or rejected clothing must not be distributed.
- Cancelled matches must not consume inventory.
- A completed distribution must not be completed twice.
- A cancelled need must not receive new matches.
- Only authorized organization members may approve allocations.
- Two concurrent requests must not reserve the same inventory units.

Use database transactions, conditional updates, and constraints appropriate to the selected data model.

---

## 21. PWA REQUIREMENTS

Implement ReWear as a Progressive Web App.

Requirements:

- Web App Manifest.
- Application name.
- Short name.
- Application icons.
- Theme color.
- Background color.
- Installability.
- Service Worker.
- Offline fallback.
- Safe caching strategy.
- Update handling.

Do not cache sensitive authenticated responses indiscriminately.

Do not pretend an offline donation submission succeeded when it has not reached the server.

Offline writes are outside MVP unless explicitly designed and implemented safely.

---

## 22. ACCESSIBILITY REQUIREMENTS

Target WCAG 2.2 AA where practical.

Include:

- Semantic HTML.
- Proper form labels.
- Accessible error messages.
- Keyboard navigation.
- Visible focus states.
- Alternative text.
- Sufficient color contrast.
- Accessible dialogs.
- Screen reader-friendly status feedback.
- Reduced-motion support.
- Touch-friendly interactions.

Do not communicate important statuses through color alone.

Use Vietnamese labels and understandable language throughout the application.

---

## 23. PERFORMANCE REQUIREMENTS

Optimize for real users on mobile devices.

Implement:

- Route-based code splitting where beneficial.
- Lazy loading for non-critical images.
- Image optimization.
- Appropriate caching.
- Efficient database queries.
- Pagination for large datasets.
- Avoidance of N+1 queries.
- Proper loading states.
- Debounced search when appropriate.

Avoid unnecessary dependencies and overly complex state management.

Use realistic performance budgets.

Do not claim performance targets have been achieved without measurement.

---

## 24. UI STATE REQUIREMENTS

Every relevant page must support:

- Loading state.
- Skeleton state.
- Empty state.
- Error state.
- Success feedback.
- Validation errors.
- Permission denied state.
- Network error state.
- Disabled state.
- Confirmation dialogs for consequential actions.

Every visible button must:

- Perform its intended action.
- Navigate to a valid page.
- Open a meaningful interaction.

Do not create non-functional buttons, fake links, or decorative controls that appear interactive.

---

## 25. TESTING REQUIREMENTS

Implement meaningful tests for core workflows.

### Unit Tests

- Matching rules.
- Matching scoring.
- Quantity calculations.
- Status transitions.
- Validation schemas.
- Impact metric calculations.

### Integration Tests

- User registration and authentication.
- Role authorization.
- Donation submission.
- Donation verification.
- Inventory creation.
- Matching generation.
- Matching approval.
- Inventory reservation.
- Receiver confirmation.
- Distribution completion.
- Reservation release.
- Organization isolation.

### End-to-End Tests

Scenario 1:

Donor submits clothing → Organization approves → Clothing becomes available.

Scenario 2:

Receiver creates need → Matching suggestion generated → Organization approves → Receiver confirms → Distribution completed.

Scenario 3:

Receiver declines → Reservation released → Inventory becomes available.

Scenario 4:

Partial allocation → Distribution completed → Need remains partially fulfilled.

Scenario 5:

Unauthorized user attempts organization action → Request denied.

Scenario 6:

Two simultaneous allocation approvals compete for the same stock → Inventory remains consistent.

Scenario 7:

Distribution completion submitted twice → Metrics and inventory update only once.

---

## 26. DEMO DATA

Create clearly identified development seed data.

Include:

- Donor demo accounts.
- Receiver demo accounts.
- Organization demo accounts.
- Organizations.
- Pending donations.
- Approved donations.
- Rejected donations.
- Verified inventory.
- Open needs.
- Partially fulfilled needs.
- Suggested matches.
- Approved matches.
- Scheduled distributions.
- Completed distributions.
- Notifications.
- Lifecycle events.

Example:

Donor submits 5 white shirts, size M.

Organization verifies 4 usable shirts.

Receiver requests 3 white shirts, size M.

Matching engine recommends 3 shirts.

Organization approves and reserves 3 shirts.

Receiver confirms.

Organization completes the handover.

Expected outcome:

- Distributed quantity: 3.
- Remaining available quantity: 1.
- Fulfilled request quantity: 3.
- Request status: FULFILLED.
- Confirmed impact increases by 3 clothing items.

Demo credentials must be restricted to development environments.

---

## 27. MVP SCOPE

### Required Phase 1 Features

- Responsive Landing Page.
- Public Community Needs.
- Authentication.
- Role-based access.
- Donor Workspace.
- Receiver Workspace.
- Organization Workspace.
- Donation Submission.
- Clothing Verification.
- Verified Inventory.
- Need Request Management.
- Rule-based Matching.
- Human Approval.
- Receiver Confirmation.
- Distribution Tracking.
- Basic Notifications.
- Lifecycle Tracking.
- Basic Impact Analytics.
- Mobile PWA.
- Functional backend and database.
- Essential automated tests.

### Out of Scope for Phase 1

- AI clothing recognition.
- AI-powered quality assessment.
- Machine-learning-based recommendations.
- Blockchain.
- Commercial transactions.
- Payment gateways.
- Advanced logistics integrations.
- Real-time chat.
- Gamification.
- Carbon credit trading.
- Advanced carbon footprint calculations.
- Multi-campus federation.
- Complex recommendation engines.

Prepare clean extension points where appropriate, but do not implement unnecessary future features.

---

## 28. DESIGN AND DEVELOPMENT REFERENCES

Use the existing ReWear Figma Design file as the visual reference:

https://www.figma.com/design/s16BuwaasZUIJC98aD2P7P

Use the existing ReWear FigJam file as the product and workflow reference:

https://www.figma.com/board/uIdwb6uI4HH6aW5362T4hT

The FigJam reference contains:

- Product Mindmap.
- Website Sitemap.
- User Flow.
- Business Flow.
- System Flow.

Inspect these references if access is available.

Do not claim to have inspected them if access is unavailable.

Treat existing designs as version-one references rather than immutable final specifications.

If a design conflicts with business integrity, accessibility, privacy, or security, document the conflict and propose a correction.

---

## 29. IMPLEMENTATION ROADMAP

### Phase 0 — Product Analysis

- Analyze requirements.
- Identify assumptions.
- Identify business invariants.
- Identify dependencies.
- Review existing repository.
- Review Figma and FigJam references when accessible.
- Define MVP scope.
- Produce an implementation plan.

### Phase 1 — Foundation

- Initialize monorepo.
- Configure frontend.
- Configure backend.
- Configure PostgreSQL.
- Configure Prisma.
- Configure shared contracts.
- Configure environment variables.
- Configure linting and formatting.
- Configure testing.

### Phase 2 — Design System and Public Website

- Implement brand tokens.
- Implement reusable UI components.
- Implement responsive layouts.
- Build Landing Page.
- Build Community Needs.
- Build authentication screens.

### Phase 3 — Authentication and Workspaces

- Implement authentication.
- Implement authorization.
- Implement protected routes.
- Implement donor dashboard.
- Implement receiver dashboard.
- Implement organization dashboard.

### Phase 4 — Core Business Modules

- Donations.
- Verification.
- Inventory.
- Need Requests.

### Phase 5 — Matching and Distribution

- Rule-based matching.
- Match approval.
- Transactional reservation.
- Receiver confirmation.
- Distribution scheduling.
- Handover completion.

### Phase 6 — Impact and Notifications

- Lifecycle events.
- Notifications.
- Public impact.
- Donor impact.
- Organization analytics.

### Phase 7 — PWA and Quality Assurance

- PWA configuration.
- Accessibility review.
- Responsive testing.
- Security review.
- Integration testing.
- End-to-end testing.
- Performance optimization.

### Phase 8 — Deployment and Documentation

- Prepare production builds.
- Prepare database migrations.
- Configure deployment.
- Document environment setup.
- Document API.
- Document architecture.
- Document demo workflow.

Complete and verify each phase before claiming it is finished.

---

## 30. ENGINEERING RULES

Follow these rules throughout implementation:

1. Do not silently change the core product concept.
2. Do not replace the product with a generic donation website.
3. Do not add commercial marketplace functionality.
4. Do not implement AI merely because the project uses an AI coding agent.
5. Do not generate fake operational functionality.
6. Do not use hardcoded dashboard metrics as production data.
7. Do not expose sensitive information.
8. Do not bypass role permissions.
9. Do not create duplicate components unnecessarily.
10. Do not use TypeScript any without a documented reason.
11. Do not ignore compiler errors.
12. Do not suppress failing tests to claim success.
13. Do not hardcode credentials.
14. Do not commit secrets.
15. Do not install unnecessary dependencies.
16. Do not rewrite working modules without justification.
17. Do not overwrite existing user changes.
18. Do not use mock data as a substitute for required backend functionality.
19. Do not implement unfinished features as if they were complete.
20. Do not claim successful deployment without verification.
21. Keep product documentation synchronized with implementation.
22. Prefer simple, reliable solutions suitable for a three-person team.
23. Use understandable names and maintainable code.
24. Validate critical operations on the backend.
25. Document important architectural decisions.

When requirements are unclear, make the smallest reversible assumption and document it.

Ask for clarification only when a decision materially changes product scope, security, data ownership, or architectural direction.

---

## 31. DEFINITION OF DONE

The ReWear MVP is considered complete only when:

- Users can register and authenticate.
- Role-based access is enforced.
- Donors can submit clothing donations.
- Organizations can verify actual clothing.
- Approved clothing enters verified inventory.
- Receivers can submit real needs.
- Matching suggestions are generated correctly.
- Organizations can approve matches.
- Inventory reservations are consistent.
- Receivers can accept or decline allocations.
- Organizations can schedule distributions.
- Completed handovers update inventory.
- Completed handovers update request fulfillment.
- Impact metrics reflect confirmed outcomes.
- Users can track lifecycle information.
- Core notifications function.
- Data persists in PostgreSQL.
- Desktop UI works.
- Mobile UI works.
- PWA requirements are implemented and verified.
- Important workflows have automated tests.
- Type checking passes.
- Linting passes.
- Production builds pass.
- Critical security issues are addressed.
- Documentation explains how to run the system.

A visually complete interface alone does not satisfy the Definition of Done.

---

## 32. REQUIRED DELIVERABLES

Deliver:

1. Complete frontend source code.
2. Complete backend source code.
3. Database schema.
4. Database migrations.
5. Development seed data.
6. Shared API contracts.
7. Reusable design system.
8. Responsive public website.
9. Three role-based workspaces.
10. Functional matching engine.
11. Functional distribution workflow.
12. PWA configuration.
13. Automated tests.
14. README.
15. Environment variable template.
16. API documentation.
17. Architecture documentation.
18. Setup instructions for Windows.
19. Deployment instructions.
20. Known limitations and future improvements.

---

## 33. AGENT EXECUTION PROTOCOL

Before writing code:

1. Read the entire specification.
2. Inspect the current workspace.
3. Identify existing files and implemented features.
4. Identify potential conflicts or missing information.
5. Summarize the product in your own words.
6. Produce a technical implementation plan.
7. Define the required files and modules.
8. Identify acceptance criteria.

Then begin implementation.

For each implementation phase:

- State the objective.
- Implement the required functionality.
- Run relevant validation commands.
- Run tests.
- Fix identified errors.
- Verify actual behavior when possible.
- Summarize changed files.
- Document assumptions.
- Report incomplete work honestly.

Maintain a project progress document:

docs/IMPLEMENTATION_PROGRESS.md

Track:

- Completed features.
- In-progress features.
- Pending features.
- Known bugs.
- Architectural decisions.
- Testing results.
- Next implementation steps.

Do not stop after generating a plan if the environment allows implementation.

Continue working within the available permissions until the agreed phase is complete.

Never claim to have executed a command, inspected a file, passed a test, or completed a feature without evidence.

---

## 34. FINAL EXECUTION DIRECTIVE

Build ReWear as a real, end-to-end, demand-driven circular clothing redistribution platform.

Preserve its core identity:

Demand First.
Verified Quality.
Human-controlled Matching.
Responsible Distribution.
Transparent Lifecycle.
Measurable Social Impact.

Prioritize correctness, usability, security, accessibility, maintainability, and complete business workflows over superficial visual complexity.

Every design decision and every technical decision must support the purpose of the product.

The final product should demonstrate how technology can ensure that reusable clothing reaches the right people based on actual needs.

Begin by analyzing the project workspace, confirming the product understanding, identifying implementation assumptions, and producing a practical implementation plan.

Then implement ReWear systematically according to the specification.

Build a product, not just a website.

**REWEAR — CŨ VỚI BẠN, MỚI VỚI AI ĐÓ.**