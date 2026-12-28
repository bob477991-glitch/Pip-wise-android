
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const CONFIG = window.OBI_CONFIG || {};
  const STORAGE_KEY = "obi_pipwise_trades_v1";

  let trades = [];
  let selectedTimeframe = "15m";
  let selectedImage = null;
  let supabase = null;
  let currentUser = null;

  try {
    trades = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(trades)) trades = [];
  } catch {
    trades = [];
  }

  function saveTrades() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trades));
  }

  function showMessage(id, message, error = false) {
    const element = $(id);
    if (!element) return;
    element.textContent = message;
    element.classList.remove("hidden");
    element.style.color = error ? "#ed7777" : "#51c69a";
  }

  function navigate(tab) {
    document.querySelectorAll(".view").forEach((view) => {
      view.classList.toggle("active", view.id === tab);
    });

    document.querySelectorAll(".nav").forEach((button) => {
      button.classList.toggle("active", button.dataset.tab === tab);
    });

    const titles = {
      overview: "Overview",
      analyze: "Chart analysis",
      journal: "Trade journal",
      performance: "Performance",
      premium: "Premium",
      admin: "Owner console"
    };

    $("pageTitle").textContent = titles[tab] || "Overview";
    $("sidebar").classList.remove("open");
    $("shade").classList.remove("open");
  }

  document.querySelectorAll("[data-tab]").forEach((button) => {
    button.addEventListener("click", () => navigate(button.dataset.tab));
  });

  document.querySelectorAll("[data-go]").forEach((button) => {
    button.addEventListener("click", () => navigate(button.dataset.go));
  });

  $("menuBtn").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
    $("shade").classList.toggle("open");
  });

  $("shade").addEventListener("click", () => {
    $("sidebar").classList.remove("open");
    $("shade").classList.remove("open");
  });

  // Chart timeframe selection
  document.querySelectorAll("#timeframes button").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll("#timeframes button").forEach((item) => {
        item.classList.remove("selected");
      });
      button.classList.add("selected");
      selectedTimeframe = button.textContent.trim();
    });
  });

  // Screenshot upload and preview
  $("chartFile").addEventListener("change", (event) => {
    const file = event.target.files?.[0];

    selectedImage = null;
    $("preview").classList.add("hidden");
    $("fileName").textContent = "";

    if (!file) return;

    const allowed = ["image/png", "image/jpeg", "image/webp"];

    if (!allowed.includes(file.type)) {
      showMessage("analysisMessage", "Please choose a PNG, JPG or WEBP image.", true);
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showMessage("analysisMessage", "Image is too large. Maximum size is 10 MB.", true);
      event.target.value = "";
      return;
    }

    selectedImage = file;

    const reader = new FileReader();

    reader.onload = () => {
      $("preview").src = reader.result;
      $("preview").classList.remove("hidden");
      $("fileName").textContent = file.name;
      $("analysisMessage").classList.add("hidden");
    };

    reader.onerror = () => {
      showMessage("analysisMessage", "Could not read this image. Try another screenshot.", true);
    };

    reader.readAsDataURL(file);
  });

  // No fake AI analysis: backend must be configured first.
  $("analyzeBtn").addEventListener("click", async () => {
    if (!selectedImage) {
      showMessage("analysisMessage", "Upload a chart screenshot first.", true);
      return;
    }

    const endpoint = CONFIG.ANALYSIS_ENDPOINT;

    if (!endpoint) {
      showMessage(
        "analysisMessage",
        "Screenshot uploaded successfully. AI analysis is not activated yet. A secure backend endpoint must be configured first."
      );
      return;
    }

    const button = $("analyzeBtn");
    button.disabled = true;
    button.textContent = "Analyzing...";

    try {
      const body = new FormData();
      body.append("image", selectedImage);
      body.append("symbol", $("symbol").value);
      body.append("timeframe", selectedTimeframe);

      const response = await fetch(endpoint, {
        method: "POST",
        body
      });

      if (!response.ok) {
        throw new Error("Analysis service returned HTTP " + response.status);
      }

      const result = await response.json();

      if (!result || !result.analysis) {
        throw new Error("The analysis service returned an invalid response.");
      }

      showMessage("analysisMessage", result.analysis);
    } catch (error) {
      showMessage("analysisMessage", error.message || "Analysis failed.", true);
    } finally {
      button.disabled = false;
      button.textContent = "✧ Analyze chart";
    }
  });

  // Journal modal
  $("addTrade").addEventListener("click", () => {
    $("tradeModal").classList.remove("hidden");
  });

  $("closeModal").addEventListener("click", () => {
    $("tradeModal").classList.add("hidden");
  });

  $("tradeModal").addEventListener("click", (event) => {
    if (event.target === $("tradeModal")) {
      $("tradeModal").classList.add("hidden");
    }
  });

  $("tradeForm").addEventListener("submit", (event) => {
    event.preventDefault();

    const form = new FormData(event.currentTarget);

    const trade = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      symbol: String(form.get("symbol") || "").trim().toUpperCase(),
      direction: String(form.get("direction")),
      entry: Number(form.get("entry")),
      sl: Number(form.get("sl")),
      tp: Number(form.get("tp")),
      outcome: String(form.get("outcome")),
      notes: String(form.get("notes") || ""),
      date: new Date().toISOString()
    };

    if (
      !trade.symbol ||
      !Number.isFinite(trade.entry) ||
      !Number.isFinite(trade.sl) ||
      !Number.isFinite(trade.tp)
    ) {
      alert("Please enter valid trade details.");
      return;
    }

    if (trade.entry <= 0 || trade.sl <= 0 || trade.tp <= 0) {
      alert("Prices must be greater than zero.");
      return;
    }

    trades.unshift(trade);
    saveTrades();
    event.currentTarget.reset();
    $("tradeModal").classList.add("hidden");
    renderAll();
  });

  function formatPrice(value) {
    return Number(value).toLocaleString(undefined, {
      maximumFractionDigits: 5
    });
  }

  function renderJournal() {
    const tbody = $("tradeRows");
    tbody.innerHTML = "";

    $("emptyJournal").classList.toggle("hidden", trades.length > 0);

    trades.forEach((trade) => {
      const row = document.createElement("tr");

      const values = [
        trade.symbol,
        trade.direction,
        formatPrice(trade.entry),
        formatPrice(trade.sl),
        formatPrice(trade.tp),
        trade.outcome,
        new Date(trade.date).toLocaleDateString()
      ];

      values.forEach((value, index) => {
        const cell = document.createElement("td");
        cell.textContent = value;

        if (index === 5) {
          if (value === "WIN") cell.className = "win";
          if (value === "LOSS") cell.className = "loss";
        }

        row.appendChild(cell);
      });

      tbody.appendChild(row);
    });

    const recent = $("recentTrades");
    recent.innerHTML = "";

    if (!trades.length) {
      recent.innerHTML = '<div class="empty">No trades recorded yet.</div>';
      return;
    }

    trades.slice(0, 5).forEach((trade) => {
      const item = document.createElement("div");
      item.style.cssText =
        "display:flex;justify-content:space-between;gap:10px;padding:12px 0;border-bottom:1px solid #252c34;font-size:12px";

      const name = document.createElement("b");
      name.textContent = trade.symbol + " · " + trade.direction;

      const result = document.createElement("span");
      result.textContent = trade.outcome;
      result.style.color =
        trade.outcome === "WIN" ? "#51c69a" :
        trade.outcome === "LOSS" ? "#ed7777" : "#d6ad62";

      item.append(name, result);
      recent.appendChild(item);
    });
  }

  function renderPerformance() {
    const closed = trades.filter((trade) =>
      ["WIN", "LOSS", "BREAKEVEN"].includes(trade.outcome)
    );

    const wins = closed.filter((trade) => trade.outcome === "WIN").length;
    const losses = closed.filter((trade) => trade.outcome === "LOSS").length;
    const winRate = closed.length ? (wins / closed.length) * 100 : 0;

    $("winRate").textContent = closed.length ? winRate.toFixed(1) + "%" : "—";
    $("perfWin").textContent = closed.length ? winRate.toFixed(1) + "%" : "—";
    $("closedTrades").textContent = closed.length;
    $("openTrades").textContent = trades.filter((trade) => trade.outcome === "OPEN").length;
    $("perfWins").textContent = wins;
    $("perfLosses").textContent = losses;
    $("perfTotal").textContent = trades.length;

    $("winHint").textContent = closed.length
      ? wins + " wins / " + closed.length + " closed"
      : "Log closed trades to calculate";

    const total = closed.length;
    const winWidth = total ? (wins / total) * 100 : 0;
    const lossWidth = total ? (losses / total) * 100 : 0;
    const breakevenWidth = total
      ? (closed.filter((trade) => trade.outcome === "BREAKEVEN").length / total) * 100
      : 0;

    $("breakdown").innerHTML = "";

    [
      ["#51c69a", winWidth],
      ["#ed7777", lossWidth],
      ["#d6ad62", breakevenWidth]
    ].forEach(([color, width]) => {
      const segment = document.createElement("span");
      segment.style.width = width + "%";
      segment.style.background = color;
      $("breakdown").appendChild(segment);
    });
  }

  function renderAll() {
    renderJournal();
    renderPerformance();
  }

  // Payment submission
  $("submitPayment").addEventListener("click", async () => {
    const reference = $("paymentRef").value.trim();

    if (!reference) {
      showMessage("paymentMessage", "Enter your transaction reference first.", true);
      return;
    }

    if (!supabase || !currentUser) {
      showMessage(
        "paymentMessage",
        "Please configure Supabase and sign in before submitting a payment.",
        true
      );
      return;
    }

    const { error } = await supabase
      .from("payments")
      .insert({
        user_id: currentUser.id,
        reference,
        amount_usd: 2,
        status: "pending"
      });

    if (error) {
      showMessage("paymentMessage", error.message, true);
      return;
    }

    $("paymentRef").value = "";
    showMessage("paymentMessage", "Payment submitted. Awaiting owner verification.");
  });

  // Supabase initialization
  async function initializeCloud() {
    if (
      !CONFIG.SUPABASE_URL ||
      !CONFIG.SUPABASE_ANON_KEY ||
      !window.supabase
    ) {
      $("authDesc").textContent =
        "Cloud accounts are not configured yet. Your journal currently saves on this device.";
      return;
    }

    try {
      supabase = window.supabase.createClient(
        CONFIG.SUPABASE_URL,
        CONFIG.SUPABASE_ANON_KEY
      );

      const { data } = await supabase.auth.getSession();
      currentUser = data.session?.user || null;

      updateAccount();

      supabase.auth.onAuthStateChange((_event, session) => {
        currentUser = session?.user || null;
        updateAccount();
      });

      if (currentUser) {
        await loadCloudTrades();
        await checkAdmin();
      }
    } catch (error) {
      console.error("Cloud initialization error:", error);
    }
  }

  function updateAccount() {
    $("accountLabel").textContent =
      currentUser?.email || "Guest workspace";

    $("accountStatus").textContent =
      currentUser ? "SIGNED IN" : "LOCAL MODE";

    $("signOut").classList.toggle("hidden", !currentUser);
  }

  $("signIn").addEventListener("click", async () => {
    if (!supabase) {
      showMessage("authMessage", "Supabase is not configured yet.", true);
      return;
    }

    const email = $("email").value.trim();

    if (!email) {
      showMessage("authMessage", "Enter your email address.", true);
      return;
    }

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin + window.location.pathname
      }
    });

    if (error) {
      showMessage("authMessage", error.message, true);
    } else {
      showMessage("authMessage", "Sign-in link sent. Check your email.");
    }
  });

  $("signOut").addEventListener("click", async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    currentUser = null;
    updateAccount();
    navigate("overview");
  });

  async function loadCloudTrades() {
    if (!supabase || !currentUser) return;

    const { data, error } = await supabase
      .from("trades")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Could not load cloud trades:", error.message);
      return;
    }

    if (data) {
      trades = data.map((item) => ({
        id: item.id,
        symbol: item.symbol,
        direction: item.direction,
        entry: Number(item.entry),
        sl: Number(item.stop_loss),
        tp: Number(item.take_profit),
        outcome: item.outcome,
        notes: item.notes || "",
        date: item.created_at
      }));

      saveTrades();
      renderAll();
    }
  }

  async function checkAdmin() {
    if (!supabase || !currentUser) return;

    const { data, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (error) return;

    if (data?.role === "admin") {
      $("adminNav").classList.remove("hidden");
    }
  }

  $("refreshPayments").addEventListener("click", loadPayments);

  async function loadPayments() {
    if (!supabase || !currentUser) {
      showMessage("paymentsList", "Sign in with an authorized admin account.", true);
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (profile?.role !== "admin") {
      showMessage("paymentsList", "Admin permission required.", true);
      return;
    }

    const { data, error } = await supabase
      .from("payments")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      showMessage("paymentsList", error.message, true);
      return;
    }

    const container = $("paymentsList");
    container.innerHTML = "";

    if (!data?.length) {
      container.textContent = "No payment submissions yet.";
      return;
    }

    data.forEach((payment) => {
      const item = document.createElement("div");
      item.style.cssText =
        "padding:15px;border-bottom:1px solid #252c34;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap";

      const details = document.createElement("div");
      details.textContent =
        "Reference: " + payment.reference +
        " · Amount: $" + payment.amount_usd +
        " · Status: " + payment.status;

      item.appendChild(details);

      if (payment.status === "pending") {
        ["approved", "rejected"].forEach((status) => {
          const button = document.createElement("button");
          button.className = "secondary";
          button.textContent = status;
          button.addEventListener("click", async () => {
            const { error: updateError } = await supabase
              .from("payments")
              .update({
                status,
                reviewed_at: new Date().toISOString(),
                reviewed_by: currentUser.id
              })
              .eq("id", payment.id);

            if (updateError) {
              alert(updateError.message);
            } else {
              await loadPayments();
            }
          });
          item.appendChild(button);
        });
      }

      container.appendChild(item);
    });
  }

  // Service worker
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((error) => {
        console.warn("Service worker unavailable:", error);
      });
    });
  }

  renderAll();
  updateAccount();
  initializeCloud();
})();
