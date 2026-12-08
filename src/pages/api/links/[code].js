import { deleteLinkByCode, getLinkByCode } from "@/lib/db";

const Handler = async (req, res) => {
	const code = req.query.code;
	if (req.method === "GET") {
		try {
			const foundLink = await getLinkByCode(code);
			if (!foundLink) {
				return res.status(404).json({ message: "Link not found." });
			}
			return res.status(200).json(foundLink);
		} catch (error) {
			console.error(error);
			return res
				.status(500)
				.json({ message: "Something went wrong. Please try again." });
		}
	}
	if (req.method === "DELETE") {
		try {
			const foundLink = await getLinkByCode(code);
			if (foundLink) {
				await deleteLinkByCode(code);
				return res.status(200).json({ message: "Link deleted." });
			}
			return res.status(404).json({ message: "Link not found." });
		} catch (error) {
			console.error(error);
			return res
				.status(500)
				.json({ message: "Something went wrong. Please try again." });
		}
	}
	return res.status(405).json({ message: "Method not allowed." });
};

export default Handler;
