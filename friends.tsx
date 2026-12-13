import { Action } from "./button";
import React, { useState, useEffect } from "react";
import { Gift, EyeOff, Users, Wifi, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

// Rejection sampling keeps every index in each shuffle step equally likely.
function draw(names: string[]) {
  const random = new Uint32Array(1),
    order = names.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const limit = 2 ** 32 - (2 ** 32 % (i + 1));
    do {
      crypto.getRandomValues(random);
    } while (random[0] >= limit);
    const j = random[0] % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const recipients: string[] = [];
  order.forEach(
    (who, i) => (recipients[who] = names[order[(i + 1) % names.length]]),
  );
  return recipients;
}
type Round = {
  names: string[];
  recipients: string[];
  turn: number;
  budget: string;
  date: string;
};
let current: Round | null = null;
let draft = "";
export function Friends({ close, celebrate, invite }) {
  const [round, set] = useState(current),
    [visible, show] = useState(false),
    [error, warn] = useState(""),
    [names, edit] = useState(draft),
    [wifi, help] = useState(!!invite);
  const list = names
    .split(/[,\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
  useEffect(() => {
    const hide = () => show(false);
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  function save(next: Round | null) {
    current = next;
    set(next);
    show(false);
  }
  function begin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (list.length < 3 || list.length > 100)
      return warn("Add 3 to 100 names.");
    if (
      list.some((n) => n.length > 40) ||
      new Set(list.map((n) => n.toLowerCase())).size !== list.length
    )
      return warn("Use distinct names of up to 40 characters each.");
    const data = new FormData(e.currentTarget);
    save({
      names: list,
      recipients: draw(list),
      turn: 0,
      budget: String(data.get("budget")).trim(),
      date: String(data.get("date")),
    });
  }
  if (wifi)
    return (
      <div className="friends">
        <Wifi />
        <h3>Play on separate devices</h3>
        <p>
          On the host Mac, open the extracted SecretSanta folder in Terminal and
          run <b>node server.mjs</b> with Node 24.
        </p>
        <p>
          Keep Terminal open. Host at{" "}
          <a
            href={"http://localhost:3000/" + (invite ? location.hash : "")}
            target="_blank"
            rel="noreferrer"
          >
            localhost:3000
          </a>{" "}
          and send the Wi-Fi invite to friends on the same trusted network.
        </p>
        <p>
          Joining from another device? Open the link your host shared. For
          different networks, the host needs a public HTTPS server.
        </p>
        <Action priority="primary" onClick={() => help(false)}>
          Play on this device instead
        </Action>
      </div>
    );
  if (!round)
    return (
      <form className="friends" onSubmit={begin}>
        <p>
          Pass one device around. Each person opens their own gift, then hides
          it before passing it on.
        </p>
        <label>
          Players · {list.length}
          <textarea
            required
            value={names}
            onChange={(e) => {
              draft = e.target.value;
              edit(draft);
              warn("");
            }}
            placeholder="Prem, Maya, Ravi"
            aria-label="Players"
            aria-invalid={!!error}
            aria-describedby={error ? "players-help players-error" : "players-help"}
          />
        </label>
        <small id="players-help">Separate names with commas or new lines.</small>
        <div className="fields">
          <label>
            Budget (optional)
            <input name="budget" placeholder="₹500" maxLength={24} />
          </label>
          <label>
            Exchange date (optional)
            <input type="date" name="date" />
          </label>
        </div>
        {error && <p id="players-error" role="alert">{error}</p>}
        <Action priority="primary">
          <Gift />
          Draw names
        </Action>
        <Action type="button" priority="utility" onClick={() => help(true)}>
          <Wifi />
          Use separate devices
        </Action>
      </form>
    );
  const { turn, recipients, budget, date } = round;
  if (turn === round.names.length)
    return (
      <div className="friends">
        <Users />
        <h3>Everyone has a match.</h3>
        <p>Keep your person a secret until the exchange.</p>
        <Action
          priority="primary"
          onClick={() => {
            save(null);
            draft = "";
            close();
          }}
        >
          Finish
        </Action>
      </div>
    );
  return (
    <div className="friends" key={turn}>
      <small>
        Player {turn + 1} of {round.names.length}
      </small>
      {visible ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <p>You’re gifting to</p>
          <h3>{recipients[turn]}</h3>
        </motion.div>
      ) : (
        <>
          <h3>Pass to {round.names[turn]}</h3>
          <p>Make sure only you can see the screen.</p>
        </>
      )}
      {(budget || date) && <p>{[budget, date].filter(Boolean).join(" · ")}</p>}
      {visible ? (
        <>
          <small>
            Remember the name. This reveal closes permanently when you pass.
          </small>
          <Action
            priority="primary"
            onClick={() => {
              const next = recipients.slice();
              next[turn] = "";
              save({ ...round, turn: turn + 1, recipients: next });
            }}
          >
            <EyeOff />
            {turn + 1 === round.names.length
              ? "Hide and finish"
              : "Hide and pass"}
          </Action>
        </>
      ) : (
        <Action
          priority="primary"
          onClick={() => {
            show(true);
            celebrate();
          }}
        >
          <Gift />
          Reveal my match
        </Action>
      )}
      <small>This round stays here until you refresh or close the page.</small>
    </div>
  );
}
