import { addClick, getLinkByCode } from "@/lib/db";
import { notFound, redirect } from "next/navigation";

const CodePage = async ({ params }) => {
	const { code } = await params;
	const foundLink = await getLinkByCode(code);
	if (!foundLink) {
		notFound();
	}
	try {
		await addClick(code);
	} catch (error) {
		console.error(error);
	}
	redirect(foundLink.url);
};
export default CodePage;
