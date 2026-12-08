# Service and database, steps 2.1 and 2.2

Service 1dcfbdd and integrated fixture ec7ea66 passed native race and unit, integration-tag vet, build and Testcontainers on Docker 29.7.2. Native coverage is recorded under 2.1 in PLAN. Three worker process runs plus an independent integrated run demonstrated startup during outage, recovery without restart, paused probe timing and bounded exit. Compose 5.4.0 verified loopback binding, PostgreSQL 18.7 and sentinel persistence. The image index includes linux/amd64 and linux/arm64. [Manual scenario and verification](https://github.com/zocimek/pudelkowo/pull/57#issuecomment-7528623924).

Independent reviewer claude-opus-5-5 approved ec7ea66 with minor findings on exact refusal evidence, the frozen pool exit oracle, the allowlisted bind diagnostic and distinguishing real versus unit drain evidence. The 2.2-review-fix task owns their disposition. No material finding blocks checkout-scoped QA work.

Follow-up 52266fa: Opus approved all four dispositions. The integrated run independently confirmed ECONNREFUSED on the stable database endpoint, clean exit 0 in 97 ms and frozen exit 1 in 5.09 s with a safe diagnostic. The smoke suite, unit race, vet, Go build, frontend check/build and changed-file hashes passed. In the integration fixture a future clean frozen-DB exit within budget also satisfies the contract.
