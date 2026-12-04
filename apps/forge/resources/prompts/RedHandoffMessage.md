Your handoff went red: {{what}} failed on commit {{commit}}{{exitCode}}. The gate failure note is in
{{gateFailureNotePath}}: read it there and do not rerun the gate to read the error. Fix the cause and commit. Then
make each gate of this message pass on your last commit, and report again. This is resume {{resume}} of
{{resumesAllowed}}, with {{callBudget}} tool calls; past them you get the wind-down message, and a red handoff after
the last resume parks the ticket for User.
