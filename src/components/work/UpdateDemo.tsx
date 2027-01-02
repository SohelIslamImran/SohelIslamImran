import { useState } from "react";
import { UpdateFlow, type UpdateFlowModel } from "./UpdateFlow";
import { UpdatePhone, type UpdatePlatform } from "./UpdatePhone";

export function UpdateDemo({ model }: { model: UpdateFlowModel }) {
	const [platform, setPlatform] = useState<UpdatePlatform>("android");
	return (
		<div className="grid min-w-0 gap-[clamp(40px,5vw,64px)]">
			<UpdatePhone platform={platform} onPlatformChange={setPlatform} />
			<UpdateFlow model={model} side={platform} />
		</div>
	);
}
