const GOLD = "#d4a056";
const BG = "#333b4a";
const INK = "#1a1a1a";
const LINE = "#161616";

type BoxProps = { x: number; y: number; w: number; h: number; lines: string[]; db?: boolean; subSize?: number };

function DB({ x, y }: { x: number; y: number }) {
	return (
		<g>
			{[0, 12, 24].map(dy => (
				<g key={dy}>
					<rect x={x} y={y + dy} width={36} height={14} rx={4} fill="#d9d9d9" stroke={INK} strokeWidth={2} />
				</g>
			))}
			<ellipse cx={x + 18} cy={y} rx={18} ry={6} fill="#ededed" stroke={INK} strokeWidth={2} />
			<rect x={x + 18} y={y + 24} width={34} height={22} fill={GOLD} stroke={INK} strokeWidth={2} />
			<text x={x + 35} y={y + 40} textAnchor="middle" fontSize={12} fontWeight={700} fill={INK}>
				DB
			</text>
		</g>
	);
}

function Box({ x, y, w, h, lines, db = true, subSize = 18 }: BoxProps) {
	const lh = 26;
	const startY = y + h / 2 - ((lines.length - 1) * lh) / 2 + 8;
	return (
		<g>
			<rect x={x} y={y} width={w} height={h} rx={14} fill={GOLD} />
			{lines.map((l, i) => (
				<text
					key={i}
					x={x + w / 2}
					y={startY + i * lh}
					textAnchor="middle"
					fontSize={i === 0 ? 24 : subSize}
					fontWeight={700}
					fill={INK}
				>
					{l}
				</text>
			))}
			{db && <DB x={x + w - 26} y={y + h - 26} />}
		</g>
	);
}

function Arrow({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
	return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={LINE} strokeWidth={5} markerEnd="url(#arch-arrow)" />;
}

/** Arquitetura MicroSTAMP: UI, infraestrutura e microsserviços STPA/CAST (Step 2 compartilhado). */
function ArchitectureDiagram() {
	const stpa = [["STEP 1"], ["STEP 3"], ["STEP 4", "Handbook"], ["STEP 4", "Formal Approach"]];
	const cast = [["STEP 1"], ["STEP 3"], ["STEP 4"], ["STEP 5"]];
	const rowY = [300, 420, 540, 660];
	const boxH = 90;
	const BUS_X = 730;
	const CAST_TRUNK_X = 1120;

	return (
		<svg
			viewBox="0 0 1510 860"
			role="img"
			aria-labelledby="arch-title arch-desc"
			style={{ fontFamily: "var(--font), sans-serif" }}
		>
			<title id="arch-title">MicroSTAMP Architecture</title>
			<desc id="arch-desc">
				MicroSTAMP UI connected to the API Gateway, which together with the Authorization Server and
				Service Registry routes requests to the STPA microservices (Steps 1, 3 and 4) and CAST
				microservices (Steps 1, 3, 4 and 5). The Step 2 Control Structure microservice is shared by
				both techniques.
			</desc>
			<defs>
				<marker id="arch-arrow" viewBox="0 0 10 10" refX={8} refY={5} markerWidth={4} markerHeight={4} orient="auto">
					<path d="M0,0 L10,5 L0,10 z" fill={LINE} />
				</marker>
			</defs>

			<rect width={1510} height={860} rx={20} fill={BG} />
			<text x={40} y={90} fontSize={64} fontWeight={800} fill={GOLD}>
				MicroSTAMP
			</text>

			{/* UI */}
			<rect x={40} y={350} width={260} height={210} rx={18} fill="#f4f4f4" />
			<text x={170} y={390} textAnchor="middle" fontSize={22} fontWeight={700} fill={INK}>
				MicroSTAMP UI
			</text>
			<rect x={85} y={410} width={170} height={125} rx={10} fill="none" stroke={INK} strokeWidth={5} />
			<line x1={85} y1={438} x2={255} y2={438} stroke={INK} strokeWidth={5} />
			{[205, 222, 239].map(cx => (
				<circle key={cx} cx={cx} cy={424} r={5} fill={INK} />
			))}
			<text x={170} y={498} textAnchor="middle" fontSize={28} fontWeight={700} letterSpacing={4} fill={INK}>
				WWW
			</text>

			{/* Infraestrutura */}
			<Box x={370} y={140} w={300} h={110} lines={["AUTH SERVER"]} />
			<Box x={370} y={400} w={300} h={110} lines={["API GATEWAY"]} db={false} />
			<Box x={370} y={650} w={300} h={110} lines={["SERVICE", "REGISTRY"]} db={false} subSize={24} />
			<Arrow x1={300} y1={455} x2={366} y2={455} />

			{/* Barramento */}
			<line x1={BUS_X} y1={165} x2={BUS_X} y2={rowY[3] + boxH / 2} stroke={LINE} strokeWidth={5} />
			{[195, 455, 705].map(y => (
				<Arrow key={y} x1={BUS_X} y1={y} x2={674} y2={y} />
			))}

			{/* Step 2 compartilhado */}
			<Box x={780} y={120} w={680} h={90} lines={["STEP 2", "Safety Control Structure · shared by STPA & CAST"]} />
			<Arrow x1={BUS_X} y1={165} x2={776} y2={165} />

			{/* STPA */}
			<rect x={765} y={260} width={330} height={560} rx={12} fill="none" stroke={GOLD} strokeWidth={2.5} strokeDasharray="10 8" />
			<text x={780} y={806} fontSize={26} fontWeight={700} fill={GOLD}>
				STPA
			</text>
			{stpa.map((lines, i) => (
				<g key={`stpa-${i}`}>
					<Box x={780} y={rowY[i]} w={290} h={boxH} lines={lines} />
					<Arrow x1={BUS_X} y1={rowY[i] + boxH / 2} x2={776} y2={rowY[i] + boxH / 2} />
				</g>
			))}

			{/* CAST */}
			<line x1={BUS_X} y1={235} x2={CAST_TRUNK_X} y2={235} stroke={LINE} strokeWidth={5} />
			<line x1={CAST_TRUNK_X} y1={235} x2={CAST_TRUNK_X} y2={rowY[3] + boxH / 2} stroke={LINE} strokeWidth={5} />
			<rect x={1145} y={260} width={330} height={560} rx={12} fill="none" stroke={GOLD} strokeWidth={2.5} strokeDasharray="10 8" />
			<text x={1160} y={806} fontSize={26} fontWeight={700} fill={GOLD}>
				CAST
			</text>
			{cast.map((lines, i) => (
				<g key={`cast-${i}`}>
					<Box x={1160} y={rowY[i]} w={290} h={boxH} lines={lines} />
					<Arrow x1={CAST_TRUNK_X} y1={rowY[i] + boxH / 2} x2={1156} y2={rowY[i] + boxH / 2} />
				</g>
			))}
		</svg>
	);
}

export default ArchitectureDiagram;
