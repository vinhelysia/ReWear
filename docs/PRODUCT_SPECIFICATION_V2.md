# REWEAR — MASTER UX/UI & PRODUCT LOGIC SPECIFICATION V2.0

## 01. ROLE AND MISSION

Act as a Senior Product Designer, Senior UX Architect, Senior Frontend Engineer, Business Analyst, and Product Engineer with expertise in building production-ready web applications.

Your mission is to design and implement the complete UX/UI experience of ReWear.

Do not build isolated screens without understanding the relationship between users, business processes, data, permissions, and application states.

Build a cohesive product in which every screen, button, interaction, form, notification, and status serves a meaningful business purpose.

The application must feel like a professionally designed, real-world technology product rather than a generic AI-generated website.

Before implementing any screen, understand:

- Who is using the screen?

- What is the user's objective?

- What information does the user need?

- What actions are available?

- What permissions are required?

- What happens after each action?

- How does the action affect other users?

- What happens when an operation fails?

- What is the next logical step in the user's journey?

---

## 02. PRODUCT UNDERSTANDING

Product name: ReWear.

Slogan: Cũ với bạn, mới với ai đó.

Product model: Demand-driven Circular Clothing Redistribution Platform.

Target community: University students, campus communities, volunteers, and authorized community organizations.

Primary interface language: Vietnamese.

Platform: Responsive Desktop Web and Mobile Progressive Web App.

ReWear is a non-commercial clothing redistribution platform that connects reusable clothing with actual clothing needs.

The product operates through three main participants:

- Donor: Người quyên góp.

- Receiver: Người nhận.

- Organization: Tổ chức kiểm duyệt và điều phối.

Core product flow:

Demand Collection → Donation → Physical Verification → Verified Inventory → Matching → Organization Approval → Receiver Confirmation → Distribution → Impact Tracking.

ReWear is not a marketplace, clothing store, or commercial trading platform.

Never introduce:

- Product prices.

- Shopping carts.

- Checkout.

- Payment gateways.

- Seller commissions.

- Product purchasing.

- Commercial transactions.

The product must communicate sustainability, trust, community, dignity, and responsible redistribution.

---

## 03. CORE BUSINESS LOGIC

The most important product principle is Demand-first Redistribution.

Instead of collecting clothing without understanding community needs, ReWear allows recipients to express their actual requirements.

Donors can browse aggregated community needs and contribute appropriate clothing.

General donations are also supported.

All donated clothing must undergo physical verification by an authorized organization.

Only verified clothing can become available inventory.

The system uses deterministic rule-based matching to recommend suitable allocations.

The organization retains final approval authority.

The receiver must confirm acceptance before distribution proceeds.

Social impact is recorded only after the actual handover is completed.

The frontend must accurately represent these business rules.

Never allow the interface to suggest that:

- Submitting a donation means it has been approved.

- Approving a donation means it has been distributed.

- Generating a match means clothing has been reserved.

- Approving a match means the receiver has received clothing.

- Scheduling a distribution means a need has been fulfilled.

Each stage must remain visually and logically distinct.

---

## 04. USER ROLE ARCHITECTURE

### 04.1. Guest

A guest is an unauthenticated visitor.

Available actions:

- View Landing Page.

- Understand how ReWear works.

- Browse anonymized community needs.

- View public impact statistics.

- View project information.

- Register.

- Login.

Restricted actions:

- Submit donations.

- Create clothing needs.

- Access private dashboards.

- Access private recipient information.

- Perform organization operations.

When a guest clicks a protected action:

1. Save the intended destination.

2. Redirect to Login or Register.

3. Complete authentication.

4. Restore the intended action if authorized.

5. Otherwise, explain the permission restriction.

### 04.2. Donor

The donor's primary objective is to contribute reusable clothing and track the outcome.

Available actions:

- Create donations.

- Save donation drafts.

- Submit donations.

- Donate toward a community need.

- Upload clothing images.

- Track verification.

- View donation history.

- View reasons for rejected donations.

- View redistribution progress.

- View personal impact.

- Receive notifications.

The donor must never have access to inventory approval, match approval, or private recipient records.

### 04.3. Receiver

The receiver's primary objective is to obtain clothing that matches actual requirements.

Available actions:

- Create clothing need requests.

- Track active requests.

- View remaining demand.

- Receive approved matching proposals.

- Accept or decline proposals.

- View pickup instructions.

- Track distributions.

- View fulfillment history.

The receiver must never be able to independently reserve unverified inventory or approve allocations.

### 04.4. Organization

The organization's primary objective is to ensure responsible redistribution.

Available actions:

- Review incoming donations.

- Verify physical clothing.

- Approve or reject donations.

- Record verified quantities.

- Manage available inventory.

- Review community needs.

- Generate matching suggestions.

- Approve or reject matches.

- Manage reservations.

- Schedule distributions.

- Confirm handovers.

- Review operational analytics.

- Track lifecycle records.

Organization accounts must be authorized.

Public registration must not automatically grant organization privileges.

All organization operations must respect the user's assigned organization scope.

Frontend permissions must reflect backend authorization.

---

## 05. APPLICATION INFORMATION ARCHITECTURE

Organize the application into five major experiences.

### A. Public Website

- Landing Page.

- About ReWear.

- How It Works.

- Community Needs.

- Community Need Details.

### B. Authentication

- Login.

- Register.

- Forgot Password.

- Reset Password.

### C. Donor Workspace

- Overview Dashboard.

- Create Donation.

- Donation History.

- Donation Details.

- Personal Impact.

### D. Receiver Workspace

- Overview Dashboard.

- Create Need Request.

- My Needs.

- Need Request Details.

- Matching Proposals.

- Matching Details.

- Distribution Tracking.

### E. Organization Workspace

- Operations Dashboard.

- Verification Queue.

- Verification Details.

- Inventory Management.

- Inventory Details.

- Need Management.

- Matching Center.

- Matching Review.

- Distribution Management.

- Distribution Details.

- Impact Analytics.

Shared experiences:

- Profile.

- Notifications.

- Account Settings.

- Privacy.

- Terms.

- Access Denied.

- Page Not Found.

Avoid unnecessary page duplication.

Related screens should reuse consistent layout patterns and shared components.

---

## 06. GLOBAL NAVIGATION LOGIC

### Public Navigation

Desktop navigation:

- ReWear Logo.

- Trang chủ.

- Cách hoạt động.

- Nhu cầu cộng đồng.

- Giới thiệu.

- Đăng nhập.

- Tham gia ngay.

When authenticated, replace authentication buttons with:

- Dashboard shortcut.

- Notification icon.

- User avatar.

- Account menu.

Mobile navigation:

- ReWear logo.

- Hamburger menu.

- Accessible navigation drawer.

- Clear authentication or dashboard action.

### Authenticated Navigation

Use a role-specific Application Shell.

Desktop:

- Sidebar.

- Top navigation.

- Breadcrumb.

- Notification button.

- User account menu.

- Main content area.

Mobile:

- Compact top navigation.

- Bottom navigation for frequently used actions where appropriate.

- Drawer for secondary features.

- Responsive content.

Sidebar items must depend on the authenticated role.

Donor navigation:

- Tổng quan.

- Quyên góp mới.

- Lịch sử quyên góp.

- Nhu cầu cộng đồng.

- Tác động của tôi.

Receiver navigation:

- Tổng quan.

- Tạo nhu cầu.

- Nhu cầu của tôi.

- Đề xuất phù hợp.

- Lịch nhận đồ.

Organization navigation:

- Tổng quan.

- Kiểm duyệt.

- Quản lý kho.

- Nhu cầu.

- Matching Center.

- Phân phối.

- Báo cáo.

Do not display unauthorized features as usable navigation items.

Highlight the active route.

Maintain consistent back navigation.

Preserve form drafts where appropriate.

Warn before leaving a form with unsaved changes.

---

## 07. LANDING PAGE EXPERIENCE

The Landing Page must explain ReWear within the first few seconds.

The visitor should immediately understand:

- What ReWear does.

- Who it helps.

- Why it is different.

- How to participate.

### Section 01 — Hero

Headline:

"Cũ với bạn, mới với ai đó."

Supporting text:

"Kết nối quần áo bạn không còn sử dụng với những người thực sự cần. Cùng ReWear mở ra một vòng đời mới cho những điều tử tế."

Primary CTA:

"Quyên góp ngay"

Secondary CTA:

"Tôi cần quần áo"

Interaction logic:

Quyên góp ngay:

- Guest → Login/Register → Donation Form.

- Donor → Donation Form.

- Other roles → Explain role restriction or offer an appropriate authorized action.

Tôi cần quần áo:

- Guest → Login/Register → Need Request Form.

- Receiver → Need Request Form.

- Other roles → Explain role restriction or offer an appropriate authorized action.

### Section 02 — Community Needs

Title:

"Cộng đồng đang cần gì?"

Display actual or explicitly labeled demo community needs.

Each card includes:

- Clothing image or category illustration.

- Clothing type.

- Category.

- Size.

- Requested quantity.

- Fulfilled quantity.

- Remaining quantity.

- Progress indicator.

- Relevant status.

- CTA: "Tôi có món đồ này".

Clicking a card opens Community Need Details.

Clicking the donation CTA opens a Donation Form with compatible fields prefilled.

Do not publicly expose the receiver's identity.

### Section 03 — Social Impact

Display:

- Món đồ đã được trao.

- Nhu cầu đã được đáp ứng.

- Người nhận được hỗ trợ.

- Lượt trao nhận hoàn tất.

Use real confirmed data.

When no data exists, show an appropriate zero or empty state.

Never invent social impact numbers in production.

### Section 04 — Problem and Solution

Explain clothing waste and unmet demand.

Highlight ReWear's demand-first approach.

### Section 05 — How It Works

Present a clear journey:

1. Đăng nhu cầu.

2. Quyên góp.

3. Kiểm duyệt.

4. Ghép nối.

5. Trao nhận.

6. Ghi nhận tác động.

Use accessible diagrams or illustrations.

### Section 06 — Why ReWear

Communicate:

- Đúng nhu cầu.

- Được kiểm duyệt.

- Ghép nối phù hợp.

- Phân phối có trách nhiệm.

- Theo dõi minh bạch.

### Section 07 — Final CTA

Headline:

"Một món đồ nhỏ. Một thay đổi lớn."

CTA:

"Tham gia ReWear"

### Section 08 — Footer

Include brand identity, navigation, privacy, terms, and valid project contact information if available.

Do not invent contact information or testimonials.

---

## 08. AUTHENTICATION UX LOGIC

### Login Page

Fields:

- Email.

- Password.

- Remember me, if supported by the authentication design.

Actions:

- Đăng nhập.

- Quên mật khẩu.

- Tạo tài khoản.

States:

- Default.

- Field validation.

- Invalid credentials.

- Loading.

- Account disabled.

- Network failure.

- Successful authentication.

On successful login:

- Restore authorized intended route.

- Otherwise redirect to the role-specific dashboard.

### Register Page

Use a simple, guided registration experience.

Step 1: Select participation role.

- Tôi muốn quyên góp.

- Tôi cần quần áo.

Organization access requires a separate authorized provisioning process.

Step 2: Enter account information.

- Họ và tên.

- Email.

- Mật khẩu.

- Xác nhận mật khẩu.

Step 3: Review and submit.

Display clear password requirements.

Avoid unnecessary collection of personal information.

Do not require receivers to publicly disclose personal hardship.

After registration, guide the user toward their first meaningful action.

---

## 09. COMMUNITY NEEDS EXPERIENCE

The Community Needs page is not a shopping catalog.

Its primary purpose is to communicate actual demand.

### Page layout

- Page title.

- Short explanation.

- Search field.

- Category filters.

- Size filters.

- Availability or remaining-demand filter.

- Sorting controls.

- Need card grid.

- Pagination or load more.

### Need Card

Display:

- Clothing category.

- Clothing type.

- Size.

- Total requested quantity.

- Fulfilled quantity.

- Remaining quantity.

- Progress.

- Need status.

Example:

Áo sơ mi trắng

Size M

Đã đáp ứng: 2/5

Còn thiếu: 3 món

CTA: Tôi có món đồ này.

The progress represents confirmed fulfillment, not submitted donations or uncompleted reservations.

### Need Details

Display:

- Clothing requirements.

- Size.

- Remaining quantity.

- General distribution area when appropriate.

- Organization information when authorized.

- Fulfillment progress.

- Donation CTA.

Do not display private receiver contact details.

### Targeted Donation Logic

When the donor selects "Tôi có món đồ này":

1. Open Donation Form.

2. Prefill clothing category and size.

3. Attach targeted need reference.

4. Display remaining demand.

5. Explain that verification and organization approval are still required.

The donor may contribute compatible quantities without being promised a specific recipient.

Handle stale demand gracefully.

If the need is fulfilled before submission, explain the change and offer general donation when supported.

---

## 10. DONOR DASHBOARD EXPERIENCE

The donor dashboard should answer:

- What can I contribute?

- What is happening to my donations?

- What impact have I created?

### Main layout

Welcome section:

"Chào bạn, [Tên người dùng]"

Primary CTA:

"Quyên góp quần áo"

Statistics:

- Tổng lượt quyên góp.

- Đang chờ kiểm duyệt.

- Đã được phê duyệt.

- Số món đã trao thành công.

Quick actions:

- Tạo quyên góp.

- Xem nhu cầu cộng đồng.

- Theo dõi quyên góp.

Content sections:

- Nhu cầu cộng đồng nổi bật.

- Quyên góp gần đây.

- Thông báo mới.

- Tác động cá nhân.

Prioritize pending actions rather than decorative charts.

When a new donor has no donations, show:

"Bạn chưa có quyên góp nào."

CTA:

"Bắt đầu quyên góp"

---

## 11. CREATE DONATION — COMPLETE FORM UX

Design a guided multi-step donation form.

### Step 1 — Clothing Information

Fields:

- Tên món đồ.

- Danh mục.

- Loại quần áo.

- Kích thước.

- Số lượng.

- Tình trạng tự khai báo.

- Mô tả bổ sung.

If multiple clothing types are included, allow separate item entries.

Do not combine incompatible categories or sizes into one inventory item.

### Step 2 — Clothing Images

Allow:

- Image upload.

- Preview.

- Remove image.

- Replace image.

Validate supported file type and size.

Display upload progress and errors.

### Step 3 — Handover Information

Display the responsible organization.

Allow selection of supported handover or collection options.

Provide clear instructions for physical verification.

Do not imply that uploading images replaces physical inspection.

### Step 4 — Review

Summarize:

- Clothing information.

- Quantity.

- Images.

- Responsible organization.

- Targeted need, if applicable.

Display:

"Quần áo sẽ được tổ chức kiểm duyệt trước khi đưa vào phân phối."

Actions:

- Quay lại.

- Lưu bản nháp.

- Gửi quyên góp.

### Submission Behavior

Disable duplicate submissions while processing.

On successful submission:

- Display reference number.

- Show current status: PENDING.

- Explain next steps.

- Offer "Theo dõi quyên góp".

- Offer "Quay về tổng quan".

Never immediately display an approved or completed state.

---

## 12. DONATION HISTORY AND DETAILS

### Donation History

Display:

- Image.

- Donation reference.

- Donation title.

- Submitted quantity.

- Verified quantity when available.

- Submission date.

- Verification status.

- Redistribution progress.

Filters:

- Tất cả.

- Bản nháp.

- Chờ kiểm duyệt.

- Đã phê duyệt.

- Đã từ chối.

Actions depend on status.

DRAFT:

- Edit.

- Delete draft.

- Submit.

PENDING:

- View details.

- Show physical handover instructions.

- Modification or cancellation only when allowed by backend policy.

APPROVED:

- View verified quantities.

- View lifecycle progress.

- View confirmed redistributed quantities.

REJECTED:

- Display rejection reason.

- Explain what can be improved.

- Allow a new donation when appropriate.

### Donation Details

Sections:

- Donation summary.

- Clothing items.

- Submitted quantity.

- Verified quantity.

- Available or reserved quantities when relevant.

- Confirmed redistributed quantity.

- Organization information.

- Verification result.

- Lifecycle timeline.

Example timeline:

Đã gửi quyên góp → Đã kiểm duyệt → Đưa vào kho → Được ghép nối → Chờ trao nhận → Đã trao thành công.

Use actual lifecycle events.

Do not show future steps as completed.

For partially distributed donations, clearly distinguish completed units from remaining units.

---

## 13. RECEIVER DASHBOARD EXPERIENCE

The receiver dashboard should answer:

- What clothing do I still need?

- Has suitable clothing been found?

- Do I need to confirm anything?

- When and where can I receive clothing?

Main sections:

- Welcome message.

- Create Need CTA.

- Active needs.

- Remaining requested quantities.

- Matching proposals awaiting confirmation.

- Upcoming distributions.

- Fulfillment progress.

- Recent notifications.

Prioritize actionable matching proposals and upcoming handovers.

Avoid emphasizing sensitive financial or personal circumstances.

Empty state:

"Bạn chưa tạo nhu cầu quần áo nào."

CTA:

"Tạo nhu cầu đầu tiên"

---

## 14. CREATE NEED REQUEST UX

Design a guided request form.

### Step 1 — Clothing Requirements

Fields:

- Danh mục.

- Loại quần áo.

- Kích thước.

- Số lượng cần.

### Step 2 — Additional Information

Optional fields:

- Ghi chú.

- Yêu cầu bổ sung.

- Preferred pickup area, if supported.

- Requested priority.

Explain that priority may require organization review.

Do not automatically treat self-declared urgency as verified priority.

### Step 3 — Review and Submit

Display the request summary.

Explain:

"ReWear sẽ tìm quần áo phù hợp từ nguồn đã được kiểm duyệt."

Also explain:

"Thông tin cá nhân của bạn sẽ không được công khai trên danh sách nhu cầu cộng đồng."

Actions:

- Quay lại.

- Gửi nhu cầu.

After success:

- Create request with OPEN status.

- Display request reference.

- Explain the matching process.

- Redirect to Need Request Details.

Do not guarantee immediate availability.

---

## 15. RECEIVER NEED DETAILS

Display:

- Request reference.

- Clothing category.

- Clothing type.

- Size.

- Requested quantity.

- Fulfilled quantity.

- Remaining quantity.

- Request status.

- Related approved matches.

- Distribution history.

- Lifecycle activity.

Use a progress bar based on completed handovers.

Example:

Requested: 5.

Fulfilled: 3.

Remaining: 2.

Progress: 60%.

Status: PARTIALLY_FULFILLED.

If a match is approved but not distributed, display it separately as a pending allocation.

Do not increase fulfilled quantity until the handover is completed.

### Available actions

OPEN:

- View progress.

- Edit or cancel when permitted.

- Wait for suitable clothing.

PARTIALLY_FULFILLED:

- View delivered quantities.

- Track remaining demand.

- Continue matching.

FULFILLED:

- View completion details.

- View distribution history.

CANCELLED:

- View cancellation information.

- Create a new request.

Cancellation involving active reservations must follow backend release rules.

---

## 16. RECEIVER MATCHING EXPERIENCE

Receivers must see only matching proposals that have been approved for them by an authorized organization.

### Matching Proposal Card

Display:

- Clothing image.

- Clothing category.

- Size.

- Verified condition.

- Allocated quantity.

- Responsible organization.

- Related need.

- Confirmation deadline, if applicable.

Actions:

- Xem chi tiết.

- Đồng ý nhận.

- Từ chối.

### Accept Logic

1. Show confirmation dialog.

2. Submit acceptance.

3. Display processing state.

4. Confirm successful allocation.

5. Guide the receiver toward scheduling or pickup information.

Acceptance does not mean the clothing has been delivered.

### Decline Logic

1. Show confirmation dialog.

2. Explain that the clothing will be released for another suitable need.

3. Submit decline request.

4. Display updated state.

5. Return to the remaining active need.

### Expired Proposal

If an allocation expires:

- Disable acceptance.

- Explain the expiration.

- Refresh request and inventory-dependent information.

- Allow the user to continue waiting for other proposals.

---

## 17. ORGANIZATION DASHBOARD — OPERATIONAL UX

The Organization Dashboard is an operational workspace, not merely a reporting dashboard.

Its main objective is to help organization staff complete the next necessary task efficiently.

### Top Priority Section

"Việc cần xử lý"

Display actionable queues:

- Quyên góp chờ kiểm duyệt.

- Nhu cầu cần xem xét.

- Matching chờ phê duyệt.

- Người nhận chờ xác nhận.

- Lịch trao nhận sắp tới.

- Phân phối cần xử lý ngoại lệ.

Each queue card must link to the corresponding filtered management page.

### Statistics

Display:

- Pending donations.

- Verified available inventory.

- Reserved inventory.

- Open requests.

- Approved matches.

- Scheduled distributions.

- Completed distributions.

### Secondary Sections

- Recent operational activity.

- Inventory overview.

- Upcoming handovers.

- Basic impact summary.

Do not give charts higher visual priority than urgent operational tasks.

---

## 18. VERIFICATION QUEUE UX

Create a searchable and filterable queue.

Display:

- Donation reference.

- Donor reference.

- Submitted clothing.

- Clothing images.

- Submitted quantity.

- Submission date.

- Physical verification status.

- Current workflow status.

Actions:

- Xem chi tiết.

- Bắt đầu kiểm duyệt.

### Verification Detail Page

Use a clear comparison layout.

Left section:

Donor-submitted information.

Right section:

Organization-verified information.

Fields:

- Verified category.

- Verified clothing type.

- Verified size.

- Verified condition.

- Verified quantity.

- Inspection notes.

The organization must explicitly confirm that physical inspection has occurred.

### Approve Action

Before approval, show:

- Submitted quantity.

- Verified quantity.

- Rejected or unapproved quantity.

- Verified clothing details.

- Resulting inventory record.

Confirm with:

"Xác nhận phê duyệt"

On success:

- Donation becomes APPROVED.

- Verified inventory is created or updated.

- Donor receives notification.

- Relevant matching suggestions may become available.

### Reject Action

Require rejection reason.

Show confirmation dialog.

On success:

- Donation becomes REJECTED.

- No available inventory is created.

- Donor receives reason.

Do not allow pending or rejected items to appear as available stock.

---

## 19. INVENTORY MANAGEMENT UX

Build a functional inventory management interface.

### Inventory Summary

Display:

- Total verified units.

- Available units.

- Reserved units.

- Distributed units.

- Unavailable units, if applicable.

### Inventory List

Columns:

- Clothing image.

- Item reference.

- Clothing category.

- Clothing type.

- Size.

- Verified condition.

- Available quantity.

- Reserved quantity.

- Distributed quantity.

- Storage location.

- Related donation.

Filters:

- Category.

- Size.

- Condition.

- Availability.

- Organization scope.

### Inventory Detail

Display:

- Verified clothing information.

- Quantity breakdown.

- Related donation.

- Active reservations.

- Related matches.

- Distribution history.

- Lifecycle timeline.

Important:

Inventory batches may simultaneously contain available, reserved, and distributed quantities.

Do not represent an entire batch using a misleading single status.

Never allow quantities to become negative.

Refresh inventory after consequential operations.

---

## 20. ORGANIZATION NEED MANAGEMENT

Display a management list of clothing needs.

Each row or card should show:

- Request reference.

- Clothing type.

- Size.

- Requested quantity.

- Fulfilled quantity.

- Remaining quantity.

- Verified priority.

- Waiting duration.

- Current status.

Filters:

- Category.

- Size.

- Priority.

- Status.

- Date.

- Remaining demand.

Actions:

- View details.

- Review priority when authorized.

- View compatible inventory.

- Open Matching Center with relevant filters.

The interface should help staff understand unmet demand, not just display a raw database table.

---

## 21. MATCHING CENTER — CORE PRODUCT EXPERIENCE

The Matching Center is the main operational differentiator of ReWear.

Design it as a decision-support workspace.

### Page Structure

- Page title.

- Matching explanation.

- Generate Suggestions action.

- Summary statistics.

- Filter panel.

- Matching suggestion list.

- Detail panel.

### Matching Suggestion Card

Use a two-sided comparison.

Left side — Verified Supply:

- Clothing image.

- Category.

- Size.

- Verified condition.

- Available quantity.

- Organization.

Right side — Actual Demand:

- Request reference.

- Requested clothing type.

- Size.

- Remaining quantity.

- Verified priority.

- Waiting duration.

Center or lower section:

- Compatibility information.

- Matching score.

- Suggested allocation quantity.

- Explanation of why the match is suitable.

Example:

Loại đồ phù hợp.

Kích thước phù hợp.

Chất lượng đã kiểm duyệt.

Số lượng có thể phân phối: 3.

Matching Score: 97/100.

### Matching Rules

Hard constraints:

- Verified clothing only.

- Compatible clothing category.

- Compatible size.

- Available stock.

- Active unfulfilled need.

- Authorized organization scope.

Illustrative score:

- Eligible match: 70 points.

- Validated priority: 5–20 points.

- Waiting time: 0–10 points.

Keep scoring configuration separate from presentation logic.

The frontend must display the backend-provided score and explanation.

Do not calculate authoritative matching results independently on the frontend.

### Generate Suggestions

When clicked:

- Show processing state.

- Request matching suggestions.

- Display actual results.

- Explain if no compatible matches exist.

Generating a suggestion must not reserve inventory.

### Match Approval

Allow an authorized organization member to review the suggested allocation.

Display:

- Available stock.

- Remaining request quantity.

- Proposed allocation.

- Expected remaining available stock after reservation.

- Expected unallocated demand after reservation.

Before approval, show confirmation dialog.

On approval:

- Backend revalidates availability.

- Inventory is reserved atomically.

- Match becomes APPROVED.

- Receiver is notified.

If inventory has changed:

- Show conflict message.

- Refresh current quantities.

- Require review of the updated suggestion.

### Match Rejection

Allow rejection with a meaningful reason when required.

Do not reserve inventory.

Allow alternative suggestions.

Never label an approved match as a completed redistribution.

---

## 22. DISTRIBUTION MANAGEMENT UX

The Distribution module manages physical clothing handovers.

### Distribution Dashboard

Display:

- Awaiting receiver confirmation.

- Ready to schedule.

- Scheduled.

- Rescheduled.

- Completed.

- Cancelled.

Provide:

- List view.

- Upcoming schedule.

- Filters by date and status.

A full calendar is optional and should not be introduced unless useful for the MVP.

### Distribution Detail

Display:

- Distribution reference.

- Related match.

- Clothing details.

- Allocated quantity.

- Receiver information visible only to authorized staff.

- Organization.

- Pickup location.

- Scheduled date and time.

- Instructions.

- Current status.

- Activity timeline.

### Schedule Action

Require valid:

- Pickup location.

- Date.

- Time.

- Instructions when needed.

Notify the receiver.

### Reschedule Action

Allow authorized staff to update the appointment.

Show old and new information.

Notify the receiver of the change.

### Cancel Action

Require confirmation.

Release inventory according to backend business rules.

Update related allocation status.

### Complete Handover Action

This is a consequential business operation.

Before completion, display:

- Clothing being handed over.

- Confirmed quantity.

- Receiver.

- Distribution reference.

- Consequences of completion.

Require explicit confirmation.

On successful completion:

- Update inventory.

- Update fulfilled quantity.

- Update need status.

- Update lifecycle events.

- Update impact statistics.

Prevent duplicate completion.

Only show completion success after the backend confirms the transaction.

---

## 23. SOCIAL IMPACT EXPERIENCE

Impact is based on confirmed redistribution outcomes.

### Public Impact

Display aggregated metrics without private user details.

### Donor Impact

Display:

- Clothing submitted.

- Clothing verified.

- Clothing redistributed.

- Completed contributions.

- Contribution history.

Clearly distinguish submitted and completed quantities.

### Organization Impact

Display:

- Verified clothing.

- Clothing redistributed.

- Fulfilled needs.

- Partially fulfilled needs.

- Unique beneficiaries.

- Completed distributions.

- Average fulfillment time where available.

Use understandable charts and meaningful time filters.

Do not fabricate CO₂ savings, water savings, or environmental equivalents.

Only display environmental estimates when a documented calculation methodology exists.

---

## 24. NOTIFICATION SYSTEM UX

Build a unified notification center.

Notification categories:

- Donation.

- Verification.

- Need Request.

- Matching.

- Distribution.

- Account.

Examples:

DONOR:

"Quyên góp của bạn đã được kiểm duyệt."

"3 món quần áo của bạn đã được trao thành công."

RECEIVER:

"ReWear đã tìm thấy quần áo phù hợp với nhu cầu của bạn."

"Bạn có lịch nhận quần áo mới."

ORGANIZATION:

"Có quyên góp mới đang chờ kiểm duyệt."

"Người nhận đã xác nhận đề xuất."

Notification features:

- Unread count.

- Read/unread states.

- Mark as read.

- Mark all as read.

- Relevant deep links.

- Timestamp.

- Empty state.

Avoid displaying sensitive personal information in notification previews.

---

## 25. STATUS DESIGN SYSTEM

Use consistent backend enums and Vietnamese display labels.

DONATION:

- DRAFT — Bản nháp.

- PENDING — Chờ kiểm duyệt.

- APPROVED — Đã phê duyệt.

- REJECTED — Đã từ chối.

NEED REQUEST:

- OPEN — Đang tìm quần áo.

- PARTIALLY_FULFILLED — Đáp ứng một phần.

- FULFILLED — Đã đáp ứng đầy đủ.

- CANCELLED — Đã hủy.

MATCH:

- SUGGESTED — Được đề xuất.

- APPROVED — Đã phê duyệt.

- CONFIRMED — Người nhận đã xác nhận.

- REJECTED — Không phù hợp.

- CANCELLED — Đã hủy.

- COMPLETED — Đã hoàn tất.

DISTRIBUTION:

- PENDING — Chờ lên lịch.

- SCHEDULED — Đã lên lịch.

- RESCHEDULED — Đã đổi lịch.

- COMPLETED — Đã bàn giao.

- CANCELLED — Đã hủy.

Semantic color rules:

- Neutral: Draft or inactive.

- Amber: Pending or awaiting action.

- Blue: Informational or scheduled.

- Green: Approved or completed.

- Red: Rejected, error, or cancelled where appropriate.

Statuses must include readable text.

Never rely exclusively on color.

Do not introduce inconsistent status names across different screens.

---

## 26. GLOBAL INTERACTION RULES

Every visible button must have a meaningful action.

Every navigation link must lead to a valid route.

Every form must have validation.

Every data-driven page must support:

- Initial loading.

- Skeleton loading where appropriate.

- Successful data.

- Empty data.

- Filtered empty data.

- Network error.

- Retry.

- Access denied.

- Stale data or conflict when relevant.

Every mutation must support:

- Default.

- Submitting.

- Success.

- Failure.

- Duplicate-submission prevention.

Use confirmation dialogs for consequential actions:

- Rejecting donations.

- Approving allocations.

- Cancelling requests with active reservations.

- Declining matches.

- Cancelling distributions.

- Completing handovers.

Do not use unnecessary confirmation dialogs for harmless navigation.

Use toasts for brief feedback.

Use persistent inline messages for errors that require correction.

Do not silently discard user-entered information.

Do not display fake success messages.

---

## 27. CROSS-ROLE DATA SYNCHRONIZATION

A ReWear operation frequently affects multiple users.

Example 1:

Donor submits donation.

Expected:

- Donor sees PENDING.

- Organization verification queue receives the donation.

- Relevant organization notifications update.

Example 2:

Organization approves donation.

Expected:

- Donor sees APPROVED.

- Verified quantity is displayed.

- Inventory becomes available.

- Verification queue updates.

- Matching data refreshes.

Example 3:

Receiver creates a need.

Expected:

- Receiver sees OPEN.

- Organization need management updates.

- Public aggregated demand updates.

- Matching data can be refreshed.

Example 4:

Organization approves match.

Expected:

- Match becomes APPROVED.

- Inventory reservation updates.

- Receiver receives a proposal.

- Organization matching queue updates.

Example 5:

Receiver declines match.

Expected:

- Match becomes CANCELLED.

- Reserved inventory is released.

- Need remains active.

- Matching data refreshes.

Example 6:

Organization completes distribution.

Expected:

- Distribution becomes COMPLETED.

- Inventory quantities update.

- Receiver fulfillment increases.

- Donor impact increases.

- Organization analytics update.

- Public impact metrics update.

- Lifecycle events become visible.

Implement query invalidation or an equivalent reliable synchronization strategy.

Do not maintain independent contradictory copies of business data across pages.

---

## 28. VISUAL DESIGN DIRECTION

Create a premium Sustainable Editorial design language.

Desired characteristics:

- Clean.

- Calm.

- Warm.

- Trustworthy.

- Human-centered.

- Modern.

- Professional.

- Accessible.

Visual inspiration:

- Sustainable fashion editorial.

- Modern social-impact platforms.

- Minimalist product design.

- Scandinavian-inspired simplicity.

Avoid:

- Generic AI dashboard templates.

- Excessive rounded cards.

- Excessive gradients.

- Neon colors.

- Heavy shadows.

- Decorative glassmorphism.

- Overuse of badges.

- Random decorative icons.

- Excessive animations.

- Dense and confusing layouts.

- E-commerce-style product purchasing patterns.

Use strong typography, intentional whitespace, balanced visual hierarchy, and meaningful photography.

---

## 29. REWEAR BRAND DESIGN SYSTEM

Color tokens:

- Brand Primary: #234B3B.

- Brand Deep: #18382A.

- Brand Secondary: #64866C.

- Brand Soft: #DCE9DC.

- Background: #F7F6EF.

- Surface: #FFFFFF.

- Text Primary: #252B27.

- Text Secondary: #626C65.

- Border: #E2E7E1.

- Success: #15803D.

- Warning: #B45309.

- Error: #B91C1C.

Typography:

Primary font: Be Vietnam Pro.

Fallback: Inter or system sans-serif.

Use a clear heading hierarchy.

Desktop display heading: approximately 56–64px.

Mobile display heading: approximately 32–36px.

Standard body: 16px.

Supporting metadata: 12–14px.

Use responsive typography.

Spacing scale:

4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 120.

Border radius:

- Small elements: 8px.

- Buttons: 12px.

- Standard cards: 16px.

- Major visual sections: 24px.

Use the provided ReWear logo.

Use Lucide React for interface icons.

Store design tokens centrally.

Do not hardcode inconsistent colors and spacing across pages.

---

## 30. REUSABLE COMPONENT ARCHITECTURE

Create and reuse components.

Foundation:

- Button.

- IconButton.

- Input.

- Select.

- Textarea.

- Checkbox.

- RadioGroup.

- FileUpload.

- Dialog.

- Drawer.

- Dropdown.

- Tooltip.

- Toast.

- Badge.

- StatusBadge.

- ProgressBar.

- Skeleton.

- EmptyState.

- ErrorState.

- Pagination.

Layout:

- PublicLayout.

- AuthLayout.

- DashboardLayout.

- Navbar.

- Sidebar.

- MobileNavigation.

- Header.

- Footer.

- Breadcrumb.

- PageHeader.

Domain components:

- CommunityNeedCard.

- DonationCard.

- DonationFormStepper.

- DonationTimeline.

- NeedRequestCard.

- FulfillmentProgress.

- VerificationComparison.

- InventoryQuantitySummary.

- MatchingComparisonCard.

- MatchingScore.

- AllocationSummary.

- DistributionCard.

- DistributionTimeline.

- NotificationItem.

- ImpactMetricCard.

- ActionQueueCard.

Create consistent reusable interaction patterns.

Avoid creating a different implementation of the same component for every page.

---

## 31. RESPONSIVE UX

Design for:

- Mobile: 390px.

- Tablet: 768px.

- Small Desktop: 1024px.

- Desktop: 1440px.

Desktop:

- Maximum main content width around 1280px.

- Sidebar workspaces.

- Multi-column layouts.

- Data tables.

- Split-view detail pages.

Mobile:

- Single-column forms.

- Stacked matching comparisons.

- Bottom-sheet filters where appropriate.

- Mobile-friendly management cards.

- Touch-friendly actions.

- Full-width primary buttons.

- Accessible navigation.

Do not simply shrink desktop tables into unreadable mobile screens.

Use responsive table-to-card patterns where appropriate.

Avoid unwanted horizontal scrolling.

Touch targets should generally be at least 44 × 44px.

---

## 32. ACCESSIBILITY AND USABILITY

Target WCAG 2.2 AA where practical.

Requirements:

- Semantic HTML.

- Proper field labels.

- Keyboard navigation.

- Visible focus.

- Accessible dialog management.

- Sufficient contrast.

- Accessible error descriptions.

- Meaningful image alternative text.

- Reduced-motion support.

- Understandable Vietnamese language.

- Consistent navigation.

Prioritize human dignity.

Do not use embarrassing labels for receivers.

Do not publicly reveal individual hardship or private identity.

Avoid misleading urgency or manipulative interaction patterns.

---

## 33. FRONTEND ARCHITECTURE

Use the existing project structure and inspect installed dependencies before making changes.

Preferred stack:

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

Use feature-based architecture.

Suggested organization:

src/\
app/\
assets/\
components/\
ui/\
layout/\
common/\
features/\
auth/\
donor/\
receiver/\
organization/\
donations/\
needs/\
verification/\
inventory/\
matching/\
distributions/\
notifications/\
impact/\
hooks/\
lib/\
services/\
routes/\
styles/\
types/\
utils/

Separate:

- Presentation.

- Server-state management.

- API services.

- Form validation.

- Domain types.

- Route authorization.

- Display formatting.

Do not place all application logic in a single App.tsx file.

Do not rewrite working repository files without a clear reason.

---

## 34. BACKEND INTEGRATION OR MOCK SERVICE MODE

If the backend is available:

- Use the real API.

- Follow agreed DTOs and enums.

- Respect actual API behavior.

- Implement loading and error states.

- Do not invent endpoints without documenting them.

If the backend is not available:

Implement a clearly isolated Mock API service layer.

Mock mode must support meaningful interactions between all three roles.

Persist demo state locally where appropriate.

Do not reset all application data whenever the page refreshes.

Include a development-only demo account switcher for testing Donor, Receiver, and Organization.

Clearly label demo mode.

The mock implementation should simulate:

- Donation submission.

- Verification.

- Inventory creation.

- Need creation.

- Matching suggestions.

- Match approval.

- Inventory reservation.

- Receiver acceptance or decline.

- Distribution scheduling.

- Distribution completion.

- Notifications.

- Impact updates.

Use the same conceptual data model and status definitions as the future backend.

Do not duplicate domain logic across unrelated page components.

Do not treat mock authorization or inventory safeguards as production security.

When switching to real API mode, the backend becomes the authoritative source of business state.

---

## 35. END-TO-END DEMO SCENARIO

The complete frontend must support the following demonstration.

STEP 1 — Receiver

Login as Receiver.

Create a request:

- Áo sơ mi trắng.

- Size M.

- Quantity: 3.

Expected:

Need status: OPEN.

Remaining quantity: 3.

STEP 2 — Donor

Login as Donor.

Browse community needs.

Select the white-shirt need.

Create donation:

- Áo sơ mi trắng.

- Size M.

- Quantity: 5.

Expected:

Donation status: PENDING.

STEP 3 — Organization

Login as Organization.

Open Verification Queue.

Verify 4 out of 5 shirts.

Approve donation.

Expected:

Verified quantity: 4.

Available inventory: 4.

STEP 4 — Organization Matching

Generate matching suggestions.

Find the compatible need for 3 shirts.

Approve allocation of 3 shirts.

Expected:

Available inventory: 1.

Reserved inventory: 3.

Distributed inventory: 0.

Match status: APPROVED.

Need fulfilled quantity: 0.

STEP 5 — Receiver

Open matching proposal.

Confirm acceptance.

Expected:

Match status: CONFIRMED.

STEP 6 — Organization Distribution

Schedule handover.

Complete actual handover of 3 shirts.

Expected:

Available inventory: 1.

Reserved inventory: 0.

Distributed inventory: 3.

Need fulfilled quantity: 3.

Need remaining quantity: 0.

Need status: FULFILLED.

Distribution status: COMPLETED.

STEP 7 — Impact

Verify donor impact increased by 3 clothing items.

Verify receiver need is fulfilled.

Verify organization analytics reflect the completed handover.

Verify public impact reflects confirmed redistribution.

Verify the entire donation lifecycle can be viewed.

This demo must work as a continuous workflow.

Do not create unrelated static demo pages that only appear functional.

---

## 36. EDGE CASES

Design and handle at least these scenarios:

- No community needs.

- No donations.

- No verified inventory.

- No compatible matching.

- Donation rejected.

- Partial verification.

- Partial fulfillment.

- Receiver declines.

- Reservation expires.

- Inventory changes during approval.

- Distribution cancelled.

- Distribution rescheduled.

- Duplicate submission.

- Duplicate completion attempt.

- Unauthorized action.

- Session expiration.

- Invalid URL.

- API unavailable.

- Image upload failure.

- Slow network.

- Mobile connectivity interruption.

- Empty search results.

- Stale notifications.

Do not hide failed operations behind generic success states.

---

## 37. EXISTING DESIGN REFERENCES

Figma UI/UX:

[https://www.figma.com/design/s16BuwaasZUIJC98aD2P7P](https://www.figma.com/design/s16BuwaasZUIJC98aD2P7P)

FigJam Product Map & Flows:

[https://www.figma.com/board/uIdwb6uI4HH6aW5362T4hT](https://www.figma.com/board/uIdwb6uI4HH6aW5362T4hT)

The FigJam contains:

- Product Mindmap.

- Website Sitemap.

- User Flow.

- Business Flow.

- System Flow.

Inspect these references if access is available.

Preserve their core product direction.

Improve usability and visual quality when necessary.

Do not claim to have inspected inaccessible references.

---

## 38. IMPLEMENTATION PRIORITIES

Implement systematically.

PHASE 01 — Product Foundation

- Inspect existing repository.

- Identify existing routes.

- Identify existing components.

- Identify API availability.

- Establish design tokens.

- Create application shell.

- Create shared components.

PHASE 02 — Public Experience

- Landing Page.

- Community Needs.

- Need Details.

- Authentication.

PHASE 03 — Donor Experience

- Dashboard.

- Donation Form.

- Donation History.

- Donation Details.

- Personal Impact.

PHASE 04 — Receiver Experience

- Dashboard.

- Need Request Form.

- Need Details.

- Matching Proposals.

- Distribution Tracking.

PHASE 05 — Organization Experience

- Operational Dashboard.

- Verification.

- Inventory.

- Need Management.

- Matching Center.

- Distribution Management.

- Impact Analytics.

PHASE 06 — Cross-role Integration

- Shared state consistency.

- Status transitions.

- Notifications.

- Lifecycle tracking.

- Impact updates.

PHASE 07 — Responsive and Quality Assurance

- Mobile layouts.

- Accessibility.

- Loading and error states.

- PWA readiness.

- Interaction testing.

- End-to-end demo.

Do not implement decorative future features before the core workflow functions correctly.

---

## 39. UI/UX ACCEPTANCE CRITERIA

The frontend is considered complete when:

- All required routes are implemented.

- Navigation is consistent.

- Every primary action works.

- Forms validate input.

- Role-specific experiences are correctly separated.

- Donation workflow works.

- Verification workflow works.

- Inventory quantities are represented accurately.

- Need request workflow works.

- Matching proposals display meaningful explanations.

- Matching approval reserves inventory through the appropriate service.

- Receiver confirmation works.

- Distribution scheduling works.

- Handover completion updates the correct data.

- Impact reflects confirmed outcomes.

- Notifications link to relevant pages.

- Empty, loading, and error states exist.

- Mobile layouts are usable.

- No major overflow or layout defects exist.

- Accessibility requirements are addressed.

- No fake production metrics exist.

- Demo and production modes are clearly distinguished.

- Type checking passes.

- Linting passes.

- Relevant tests pass.

- Production build succeeds.

A beautiful Landing Page alone is not a complete product.

---

## 40. AGENT EXECUTION DIRECTIVE

Before implementing:

1. Read this entire specification.

2. Inspect the existing codebase.

3. Analyze implemented functionality.

4. Review available design references.

5. Identify missing screens.

6. Identify broken or incomplete interactions.

7. Identify inconsistent business states.

8. Create a practical implementation plan.

9. Identify assumptions and backend dependencies.

Then implement the product.

Do not stop after generating a plan.

Do not redesign existing working functionality unnecessarily.

Prioritize completing the full end-to-end UX.

For each phase:

- Implement.

- Verify.

- Test.

- Fix.

- Document.

Maintain:

docs/UI_UX_PROGRESS.md

Record:

- Completed screens.

- Completed user flows.

- Completed interactions.

- Remaining tasks.

- Known limitations.

- Backend dependencies.

- Testing results.

Never claim that a screen, interaction, test, or business workflow is complete without evidence.

The final product must demonstrate the complete ReWear journey:

A real clothing need is created.

A donor contributes suitable clothing.

An organization verifies the clothing.

The matching engine recommends an allocation.

The organization approves the allocation.

The receiver confirms.

The clothing is physically handed over.

The system records the completed redistribution and its social impact.

Preserve the identity of ReWear throughout the entire experience.

DEMAND FIRST.\
VERIFIED QUALITY.\
RESPONSIBLE MATCHING.\
TRANSPARENT DISTRIBUTION.\
MEASURABLE IMPACT.

Build a complete product experience, not just a collection of attractive screens.

REWEAR — CŨ VỚI BẠN, MỚI VỚI AI ĐÓ.
