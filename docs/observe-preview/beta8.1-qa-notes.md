# Preview QA 8.1

First run: all 63 responsive screen/width combinations passed, 15/19 test groups passed. The timer test assumed a tick at 1.25 seconds; the first display tick can lag due to interval alignment. Three follow-on checks cascaded because the clock remained active. 8.1 refreshes elapsed time every 250ms, refreshes on visibility, polls for displayed progress for up to 7 seconds and always stops the clock in finally. Added genuine synthetic file input upload and invalid PDF signature rejection. Must rerun on deployed Preview; no production action.
