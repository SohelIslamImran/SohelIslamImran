export function Landscape() {
	return (
		<div className="sky" aria-hidden="true">
			<div className="sun"></div>
			<svg viewBox="0 0 1600 650" preserveAspectRatio="none">
				<defs>
					<linearGradient id="far" x2="0" y2="1">
						<stop stopColor="#b4adf7" />
						<stop offset="1" stopColor="#fbdae7" />
					</linearGradient>
					<linearGradient id="mid" x2=".92" y2=".3">
						<stop stopColor="#7188e6" />
						<stop offset=".5" stopColor="#b4b9ff" />
						<stop offset="1" stopColor="#fb9f96" />
					</linearGradient>
					<linearGradient id="near" x2=".45" y2="1">
						<stop stopColor="#4151aa" />
						<stop offset=".7" stopColor="#737ce7" />
						<stop offset="1" stopColor="#414bac" />
					</linearGradient>
					<linearGradient id="front" x2="1" y2=".1">
						<stop stopColor="#142666" />
						<stop offset=".6" stopColor="#423b9d" />
						<stop offset="1" stopColor="#9662cf" />
					</linearGradient>
				</defs>
				<path
					fill="url(#far)"
					d="M0 215Q120 184 290 246T656 280Q871 212 1050 242T1340 206Q1460 160 1600 174V650H0Z"
				/>
				<path
					fill="url(#mid)"
					d="M0 230C120 174 250 227 390 296S690 407 1090 292S1380 264 1600 180V650H0Z"
				/>
				<path
					fill="url(#near)"
					d="M0 212C162 227 299 339 499 378C820 446 969 328 1178 348S1430 304 1600 269V650H0Z"
				/>
				<path
					fill="url(#front)"
					d="M0 324C149 304 378 478 608 467S998 382 1168 414Q1400 461 1600 343V650H0Z"
				/>
				<path fill="#171e59" d="M0 419Q110 405 372 532T961 538Q1290 434 1600 458V650H0Z" />
			</svg>
		</div>
	);
}
