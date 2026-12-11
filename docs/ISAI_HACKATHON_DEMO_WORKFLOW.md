# GRAMYA ERP — Complete Read-Aloud Screencast Script (ISAI Hackathon)

**Repository:** `https://github.com/m-pranav-67/Gramya`  
**Live App:** `https://gramya-gilt.vercel.app`  
**Backend API:** `https://gramya.onrender.com`  
**Estimated Duration:** 12–14 minutes

> **30 Seconds Before You Hit Record:**
> 1. Open `https://gramya.onrender.com/health` in a tab so Render's free tier wakes up (`{"success":true,"message":"KALAI360 Backend API is running"}`).
> 2. Open `https://gramya-gilt.vercel.app/login` at `1440×900` (`100%` zoom).

---

## Step 1 — Super Admin Creates a New Cluster (`0:00 – 1:30`)
**Login:** `SUPER_ADMIN` (`demo.admin@gramya.test`)  
**Page:** `/login` → `/clusters`

**What to Click:**
1. Sign in as **Super Admin** on `/login`.
2. In the left sidebar under **Operations**, click **Artisan Clusters** (`/clusters`).
3. Click **Create Cluster**, enter:
   - **Name:** `Kaveri Craft Cluster`
   - **Region:** `Tamil Nadu`
   - **Max Daily Capacity:** `50`
4. Click **Save**.

**Read Aloud:**
> "Hello judges, welcome to **Gramya ERP**, our AI-powered artisan production intelligence and fulfilment platform built for rural manufacturing collectives like Kottravai. Instead of clicking through disconnected pages, I'm going to walk you through one complete, real-world business lifecycle—from onboarding a brand-new artisan and cluster, to fulfilling a corporate order across six different roles.
>
> I've signed in as **Super Admin** using secure `HttpOnly` cookie authentication. First, let's go to **Artisan Clusters** and create a brand-new cluster called **Kaveri Craft Cluster** in Tamil Nadu. Once saved, this cluster is persisted in MongoDB Atlas and immediately available across the entire ERP."

---

## Step 2 — Super Admin Registers a New Artisan & Assigns Them to the New Cluster (`1:30 – 3:00`)
**Login:** `SUPER_ADMIN` (stay logged in)  
**Page:** `/artisan-registration` → `/artisans`

**What to Click:**
1. In the **Operations** sidebar, click **Artisan Registration** (`/artisan-registration`).
2. Click **Create Artisan** and fill:
   - **Full name:** `Kavitha S.`
   - **Email address:** `kavitha.demo@gramya.test`
   - **Initial password:** *(enter your 8+ character demo password)*
   - **Phone number:** `9876543210`
   - **Account status:** `ACTIVE`
   - **Age:** `29`
   - **Gender:** `Female`
   - **Address:** `Madurai, Tamil Nadu`
   - **Cluster:** Select **`Kaveri Craft Cluster`**
   - **Skills:** `Palm weaving, Basketry`
3. Click **Register Artisan**.
4. Click **Artisan Management** (`/artisans`) to show `Kavitha S.` listed under `Kaveri Craft Cluster`.

**Read Aloud:**
> "In Gramya, artisans cannot self-register on a public signup page—only a Super Admin or Cluster Manager can provision artisan accounts. Here in **Artisan Registration**, I'll register **Kavitha S.** with her login credentials, demographic details, craft skills, and assign her directly to our newly created **Kaveri Craft Cluster**.
>
> Behind the scenes, the backend creates both a `User` authentication record with the `ARTISAN` role and an `Artisan` operational profile linked to `Kaveri Craft Cluster`. If we check **Artisan Management**, Kavitha is now live in the directory."

---

## Step 3 — Corporate Buyer Places an Order (`3:00 – 4:30`)
**Role Switch:** Top-right **User Profile** → **Logout** → Sign in as `CORPORATE_BUYER` (`demo.buyer@gramya.test`)  
**Page:** `/orders`

**What to Click:**
1. Sign in as **Corporate Buyer**.
2. Open **Corporate Orders** (`/orders`).
3. Click **New Order**, select a **Product**, enter **Quantity** (e.g., `10`), pick a **Due Date**, and click **Submit**.

**Read Aloud:**
> "Now let's switch roles. I'll log out and sign in as a **Corporate Buyer**. Notice how the sidebar automatically scopes down to only what a buyer is authorized to see.
>
> I'll open **Corporate Orders** and place a new order for 10 units. When I submit, it's saved in MongoDB as a `CorporateOrder` with status **`SUBMITTED`**, ready for operations review."

---

## Step 4 — Super Admin Checks Feasibility & Allocates Task to the New Cluster (`4:30 – 6:30`)
**Role Switch:** **Logout** → Sign in as `SUPER_ADMIN` (`demo.admin@gramya.test`)  
**Page:** `/feasibility` → `/orders` → `/tasks`

**What to Click:**
1. Open **Order Feasibility Engine** (`/feasibility`), select the newly created `SUBMITTED` order, and click **Analyze Feasibility**.
2. Open **Corporate Orders** (`/orders`), click the **eye/detail** button on the order, select **`Kaveri Craft Cluster`** in the **Assign cluster** dropdown, and click **Approve allocation** (status becomes `PLANNING`).
3. Open **Task Allocation** (`/tasks`), click **Create Task**, select the `PLANNING` order, select **`Kavitha S.`** from the artisan dropdown, enter `10` units, and click **Save**.

**Read Aloud:**
> "Switching back to **Super Admin**, before we commit to this order, I'll open the **Order Feasibility Engine**. It reads the product's Bill of Materials, checks live raw-material inventory, and evaluates cluster capacity against the due date—all read-only, without deducting stock prematurely.
>
> Next, in **Corporate Orders**, I'll assign this order to **Kaveri Craft Cluster** and click **Approve allocation**, moving the order to **`PLANNING`**. Now, when I open **Task Allocation** and select this order, the artisan dropdown automatically filters to artisans in Kaveri Craft Cluster—so **Kavitha S.** appears right away, and I'll assign the 10-unit production task to her."

---

## Step 5 — Newly Created Artisan Logs In, Sees Task & Checks In (`6:30 – 8:15`)
**Role Switch:** **Logout** → Sign in as `ARTISAN` (`kavitha.demo@gramya.test` + the password from Step 2)  
**Page:** `/dashboard` → `/tasks` → `/profile`

**What to Click:**
1. On the Artisan **Dashboard** (`/dashboard`), point out the task in **Today's tasks**.
2. Click **Check in** on the attendance card (`Mark your attendance`).
3. Open **Task Allocation** (`/tasks`) and update completed units (e.g., `10`).
4. *(Optional)* Click top-right **User Profile** → **View Profile** (`/profile`) to show `Kaveri Craft Cluster` and her personal/craft details.

**Read Aloud:**
> "Now let's log in using the exact email and password we created for **Kavitha S.** in Step 2. Right on her **Dashboard**, she sees the 10-unit task we just assigned to her, along with a scoped sidebar containing only her tasks, attendance, earnings, and profile.
>
> She clicks **Check in** to record her daily attendance in MongoDB, and then updates her completed units on the task. Everything is tracked in real time."

---

## Step 6 — Quality Inspector Approves the Production Batch (`8:15 – 9:30`)
**Role Switch:** **Logout** → Sign in as `QUALITY_INSPECTOR` (`demo.inspector@gramya.test`)  
**Page:** `/batches` → `/quality`

**What to Click:**
1. Open **Production Batches** (`/batches`) to show the batch associated with the order.
2. Open **Quality Control** (`/quality`), select the batch, record the inspection, and click **Approve** (`ProductBatch` → `APPROVED`).

**Read Aloud:**
> "Next, I'll sign in as the **Quality Inspector**. Before any order can leave the facility, its production batch must pass quality control. I'll open the batch, complete the inspection, and mark it **`APPROVED`**, which unlocks it for dispatch."

---

## Step 7 — Cluster Manager Approves Dispatch (`9:30 – 10:45`)
**Role Switch:** **Logout** → Sign in as `CLUSTER_MANAGER` (`demo.manager@gramya.test`)  
**Page:** `/dispatch`

**What to Click:**
1. Open **Dispatch & Fulfilment** (`/dispatch`).
2. Click **Prepare Dispatch**, select the ready order and the `APPROVED` batch, enter **Carrier** (`Blue Dart`) and **Tracking Number** (`GRY-1001`), and click **Save**.
3. Advance the dispatch status through **`READY → PACKED → SHIPPED → DELIVERED`** (`CorporateOrder` → `FULFILLED`).

**Read Aloud:**
> "Now I'll sign in as the **Cluster Manager** to handle fulfilment. In **Dispatch & Fulfilment**, I select the ready order and the quality-approved batch, enter the carrier and tracking number, and step the shipment through Packed, Shipped, and Delivered—marking the corporate order **`FULFILLED`**."

---

## Step 8 — Wrap-Up: AI Copilot, Dashboard & Earnings (`10:45 – 12:30`)
**Role Switch:** **Logout** → Sign in as `SUPER_ADMIN` (`demo.admin@gramya.test`)  
**Pages:** `/copilot` → `/dashboard` → `/earnings`

**What to Click:**
1. **AI Operations Copilot** (`/copilot`): Ask *"What is the current order status?"* and *"Summarize the current production status."*
2. **Dashboard** (`/dashboard`): Show the updated KPIs and Production Overview chart, click **Export** to download a sanitized `.xlsx` Excel workbook, and click **தமிழ்** in the topbar to translate the UI into Tamil (then **English** to switch back).
3. **Artisan Earnings** (`/earnings`): Show artisan payout records and approval status.

**Read Aloud:**
> "To wrap up as **Super Admin**, let's look at three final capabilities. First, our **AI Operations Copilot** answers natural-language questions about orders, production tasks, and inventory directly from live MongoDB records—never fabricating data.
>
> Second, back on the **Dashboard**, we see our live metrics updated, we can export any table to a genuine sanitized `.xlsx` Excel file, and we have a one-click **Tamil / English** toggle in the top bar so regional teams can work in Tamil.
>
> Finally, in **Artisan Earnings**, managers can review and approve artisan payouts. That completes the end-to-end Gramya ERP lifecycle. Thank you for watching!"
