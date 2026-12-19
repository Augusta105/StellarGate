//! In-process notification of payments leaving `pending` (issue #1200).
//!
//! `horizon::settle` and `expiry` publish here after their DB write commits;
//! `GET /v1/payments/{id}?wait=N` subscribes and returns as soon as its
//! payment's status changes, instead of the caller polling.
//!
//! The channel is process-wide rather than a field on `AppState` so the many
//! test fixtures that build `AppState` literally do not all need to change.
//! Notifications are only a wake-up hint: handlers re-read the row from the DB
//! after receiving one, so a lagged or dropped message can only delay a
//! response, never return a stale status.

use std::sync::OnceLock;

use tokio::sync::broadcast;

/// Buffered notifications per subscriber before the oldest are dropped.
const CHANNEL_CAPACITY: usize = 256;

fn sender() -> &'static broadcast::Sender<String> {
    static TX: OnceLock<broadcast::Sender<String>> = OnceLock::new();
    TX.get_or_init(|| broadcast::channel(CHANNEL_CAPACITY).0)
}

/// Announce that `payment_id` has left `pending`. Call only after the status
/// write has been committed. Having no subscribers is not an error.
pub fn publish(payment_id: &str) {
    let _ = sender().send(payment_id.to_string());
}

/// Receive the ids of payments whose status has changed since this call.
pub fn subscribe() -> broadcast::Receiver<String> {
    sender().subscribe()
}
