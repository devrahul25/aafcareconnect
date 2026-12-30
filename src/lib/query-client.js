import { QueryClient } from '@tanstack/react-query';


export const queryClientInstance = new QueryClient({
	defaultOptions: {
		queries: {
			refetchOnWindowFocus: false,
			retry: 1,
			// Going back to a page within this time shows it at once. Changes made here refresh it straight away.
			staleTime: 30_000,
		},
	},
});