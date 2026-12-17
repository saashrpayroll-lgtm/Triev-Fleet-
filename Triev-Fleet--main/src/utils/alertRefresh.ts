// A fixed window keeps alerts updating even during a continuous import.
export function watchAlertRefresh(refresh: () => Promise<void>) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending = true;
    let running = false;
    let stopped = false;

    function schedule() {
        if (stopped || document.hidden || running || timer !== undefined || !pending) return;
        timer = setTimeout(run, 5000);
    }

    async function run() {
        timer = undefined;
        if (stopped || document.hidden) return;
        pending = false;
        running = true;
        try {
            await refresh();
        } finally {
            running = false;
            schedule();
        }
    }

    function invalidate() {
        pending = true;
        schedule();
    }

    document.addEventListener('visibilitychange', schedule);
    const poll = setInterval(invalidate, 10 * 60 * 1000);
    void run();

    return {
        invalidate,
        stop() {
            stopped = true;
            clearTimeout(timer);
            clearInterval(poll);
            document.removeEventListener('visibilitychange', schedule);
        },
    };
}
