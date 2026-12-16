# bboxy450 papers. `make` builds dist/; `make check` is the gate; `make deploy` publishes.
SING_REV := ba92f9e6a2c11d758113f2b3771a522f935e9a79
DEN := .tools/bin/bboxy450-den
WASM := viewer/target/wasm32-unknown-unknown/release/viewer.wasm

all: check
	python3 build.py --table
	cd viewer && cargo build --release --target wasm32-unknown-unknown
	python3 build.py

# The Den checker, built from the same Singularity commit the specs are copied from. Nothing global.
$(DEN):
	cargo install --quiet --root .tools --git https://github.com/bboxy450/bboxy450-singularity --rev $(SING_REV) bboxy450-den

# Every paper is a sound Den record with title, intent, claims, evidence, origin and date,
# its links resolve, and every copied spec still has the bytes Singularity has at SING_REV.
check: $(DEN)
	$(DEN) check --root . papers/
	python3 build.py --check
	python3 verify.py

# Copy the specs again from a local Singularity checkout: make mirror SING=~/src/bboxy450-singularity SING_REV=<sha>
mirror:
	rm -rf specs/singularity && mkdir -p specs/singularity
	git -C $(SING) archive $(SING_REV) .bboxy/specs | tar -x --strip-components=2 -C specs/singularity
	echo "https://github.com/bboxy450/bboxy450-singularity $(SING_REV)" > specs/singularity/ORIGIN
	python3 build.py --drop-forbidden

deploy: all
	npx wrangler deploy
	python3 verify.py --live

.PHONY: all check mirror deploy
